using E_commerce.Services.Mapping;
using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Services.Specifications;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.OrderDTOs;
using E_commerce.Shared.CommonResult;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.Services
{
    public class OrderService : IOrderService
    {
        private readonly IBasketRepository _basketRepository;
        private readonly IPictureUrlBuilder _pictures;

        public OrderService(IBasketRepository basketRepository , IUnitOfWork unitOfWork , IPictureUrlBuilder pictures)
        {
            _basketRepository = basketRepository;
            UnitOfWork = unitOfWork;
            _pictures = pictures;
        }

        public IUnitOfWork UnitOfWork { get; }

        public async Task<Result<OrderToReturnDTO>> CreateOrderAsync(OrderDTO orderDTO, string userId, string email)
        {
            
            var OrderAddress = orderDTO.AddressDTO.ToEntity();

            var Basket = await _basketRepository.GetBasketAsync(orderDTO.BasketId);
            if (Basket == null || !Basket.CanBeUsedBy(userId)) return Errors.NotFound("Basket.NotFound", $"the basket with id : {orderDTO.BasketId} is null");
            if (Basket.Items.Count == 0) return Errors.Validation("Basket.Empty", "The basket is empty.");


            if (!Enum.TryParse<PaymentMethod>(orderDTO.PaymentMethod, true, out var paymentMethod))
                return Errors.Validation("Order.InvalidPaymentMethod", $"Payment method '{orderDTO.PaymentMethod}' is not supported.");

            // Payment: a card order needs its Stripe payment intent first.
            if (paymentMethod == PaymentMethod.Card && string.IsNullOrEmpty(Basket.PaymentIntentId))
                return Errors.Validation("Order.PaymentRequired", "Create the payment first: POST api/Payment/{basketId}.");

            var OrderRepo = UnitOfWork.GetRepository<Order, Guid>();

            var DeliveryMethod = await UnitOfWork.GetRepository<DeliveryMethod , int>().GetById(orderDTO.DeliveryMethodId);
            if (DeliveryMethod == null) return Errors.NotFound("DeliveryMethod.NotFound", $"the delivery method with id {orderDTO.DeliveryMethodId} is not Found");

            // Stock changes and the order are saved together: if anything fails, nothing is taken from the stock.
            await using var transaction = await UnitOfWork.BeginTransactionAsync();

            // A card checkout that is retried replaces its earlier order: give that order's pieces back first.
            if (paymentMethod == PaymentMethod.Card && !string.IsNullOrEmpty(Basket.PaymentIntentId))
            {
                var Spec = new OrderWithPaymentIntentSpecifications(Basket.PaymentIntentId, includeItems: true);
                var ExistOrder = await OrderRepo.GetById(Spec);
                if (ExistOrder is not null)
                {
                    if (ExistOrder.Status != OrderStatus.Pending && ExistOrder.Status != OrderStatus.PaymentFailed)
                        return Errors.Conflict("Order.AlreadyPaid", "This payment already belongs to an order that was paid.");
                    foreach (var oldItem in ExistOrder.Items)
                        await UnitOfWork.ReleaseStockAsync(oldItem.Product.ProductId, oldItem.Quantity);
                    OrderRepo.Remove(ExistOrder);
                }
            }

            // Each line takes its pieces in one atomic UPDATE (... WHERE Stock >= quantity), so two customers
            // can never both buy the last piece. The price always comes from the database, never from the client.
            foreach (var item in Basket.Items)
            {
                if (!item.Product.IsActive)
                    return Errors.Conflict("Order.ProductUnavailable", $"Product '{item.Product.Name}' is no longer sold.");
                if (!await UnitOfWork.TryReserveStockAsync(item.ProductId, item.Quantity))
                    return Errors.Conflict("Order.OutOfStock", $"Product '{item.Product.Name}' does not have enough stock left.");
            }

            List<OrderItem> OrderItems = Basket.Items.Select(item => CreateOrderItem(item, item.Product)).ToList();
            var SubTotal = OrderItems.Sum(I => I.Price * I.Quantity);
            var Order = new Order()
            {
                UserId = userId,
                UserEmail = email,
                Address = OrderAddress,
                DeliveryMethod = DeliveryMethod,
                Items = OrderItems,
                SubTotal = SubTotal,
                PaymentMethod = paymentMethod,
                PaymentIntentId = paymentMethod == PaymentMethod.Card ? Basket.PaymentIntentId : null,
                Status = OrderStatus.Pending
            };

            await OrderRepo.AddAsync(Order);

            int Result =  await UnitOfWork.SaveChangesAsync();
            if (Result == 0) return Errors.Failure("Order.Failure", "Order Cannot Be Created");
            await transaction.CommitAsync();

            return Order.ToDto(_pictures);

        }


        public async Task<Result<IEnumerable<OrderToReturnDTO>>> GetAllOrdersAsync(string userId)
        {
            
            var Spec = new OrderSpecifications(userId);
            var Orders = await UnitOfWork.GetRepository<Order , Guid>().GetAllAsync(Spec);

            // A new customer simply has no orders yet: that's an empty list (200), not an error (404).
            var Data = Orders.Select(o => o.ToDto(_pictures)).ToList();
            return Result<IEnumerable<OrderToReturnDTO>>.Ok(Data);
            
        }

        public async Task<Result<IEnumerable<DeliveryMethodDTO>>> GetDeliveryMethods()
        {
            var deliveryMethods = await UnitOfWork
                .GetRepository<DeliveryMethod, int>()
                .GetAllAsync();

            if (deliveryMethods == null || !deliveryMethods.Any())
                return Result<IEnumerable<DeliveryMethodDTO>>
                    .Fail(Errors.NotFound("NotFound", "No Delivery Method Found"));

            var data = deliveryMethods.Select(d => d.ToDto()).ToList();

            return Result<IEnumerable<DeliveryMethodDTO>>.Ok(data);
        }

        public async Task<Result<OrderToReturnDTO>> GetOrderByIdAsync(Guid id, string userId)
        {
            var Spec = new OrderSpecifications(id, userId);
            // GetById (one order), not GetAllAsync (a list): a list can never be null, so "not found" was never reported.
            var Order = await UnitOfWork.GetRepository<Order, Guid>().GetById(Spec);

            if (Order is null)
                return Errors.NotFound("Order Not Found");

            
            return Order.ToDto(_pictures);

        }

        public async Task<Result<IEnumerable<OrderToReturnDTO>>> GetAllOrdersForAdminAsync()
        {
            // Null userId in OrderSpecifications might need a new spec, or we can just create one.
            var Spec = new OrderSpecifications(userId: null);
            var Orders = await UnitOfWork.GetRepository<Order, Guid>().GetAllAsync(Spec);

            var Data = Orders.Select(o => o.ToDto(_pictures)).ToList();
            return Result<IEnumerable<OrderToReturnDTO>>.Ok(Data);
        }

        /// <summary>Which status an order may move to from each status. Delivered and Cancelled are final.</summary>
        private static readonly Dictionary<OrderStatus, OrderStatus[]> AllowedTransitions = new()
        {
            [OrderStatus.Pending] = [OrderStatus.PaymentReceived, OrderStatus.PaymentFailed, OrderStatus.Shipped, OrderStatus.Cancelled],
            [OrderStatus.PaymentFailed] = [OrderStatus.Pending, OrderStatus.PaymentReceived, OrderStatus.Cancelled],
            [OrderStatus.PaymentReceived] = [OrderStatus.Shipped, OrderStatus.Cancelled],
            [OrderStatus.Shipped] = [OrderStatus.Delivered],
            [OrderStatus.Delivered] = [],
            [OrderStatus.Cancelled] = [],
        };

        public static bool CanMove(OrderStatus from, OrderStatus to) =>
            AllowedTransitions.TryGetValue(from, out var next) && next.Contains(to);

        public async Task<Result<OrderToReturnDTO>> UpdateOrderStatusAsync(Guid orderId, string statusText)
        {
            if (!Enum.TryParse<OrderStatus>(statusText, true, out var status) || !Enum.IsDefined(status))
                return Errors.Validation("InvalidStatus", $"Status '{statusText}' is not valid.");

            var Spec = new OrderSpecifications(orderId, userId: null);
            var Order = await UnitOfWork.GetRepository<Order, Guid>().GetById(Spec);
            if (Order is null)
                return Errors.NotFound("Order Not Found");
            if (Order.Status == status)
                return Order.ToDto(_pictures);
            if (!CanMove(Order.Status, status))
                return Errors.Conflict("Order.InvalidTransition", $"An order can't go from {Order.Status} to {status}.");

            await using var transaction = await UnitOfWork.BeginTransactionAsync();
            // A cancelled order gives its pieces back to the stock.
            if (status == OrderStatus.Cancelled)
            {
                foreach (var item in Order.Items)
                    await UnitOfWork.ReleaseStockAsync(item.Product.ProductId, item.Quantity);
            }
            Order.Status = status;
            UnitOfWork.GetRepository<Order, Guid>().Update(Order);
            await UnitOfWork.SaveChangesAsync();
            await transaction.CommitAsync();
            return Order.ToDto(_pictures);
        }

        private static OrderItem CreateOrderItem(Domain.Entities.BasketModule.BasketItem item, Product product)
        {
            return new OrderItem()
            {
                Product = new ProductItemOrdered() { ProductId = product.ID, PictureUrl = product.PictureUrl, ProductName = product.Name },
                Price = product.Price,
                Quantity = item.Quantity


            };
        }


    }
}
