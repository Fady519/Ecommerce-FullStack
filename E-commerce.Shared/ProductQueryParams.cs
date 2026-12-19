using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.Shared
{
    public class ProductQueryParams
    {

        public int? TypeId { get; set; }

        public int? BrandId { get; set; }

        public string? Search {  get; set; }

        public ProductSortingOptions Sort { get; set; }

        private int _pageIndex = 1;

        public int PageIndex
        {
            get
            {
                return _pageIndex;
            }
            set
            {
                _pageIndex = (value <= 0) ? 1 : value;
            }
        }

        public const int DefaultPageSize = 12;
        public const int MaxPageSize = 48;
        private int _pageSize = DefaultPageSize;

        public int PageSize
        {
            get
            {
                return _pageSize;
            } 
            set
            {
                if(value <= 0)
                {
                    _pageSize = DefaultPageSize;
                }
                else if(value > MaxPageSize)
                {
                    _pageSize = MaxPageSize;
                }
                else
                {
                    _pageSize = value;
                }

            }
        }



    }
}
