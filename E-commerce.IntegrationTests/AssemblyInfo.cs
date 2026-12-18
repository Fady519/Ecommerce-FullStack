// The integration tests share one real SQL Server database (stock, orders, users), so test classes
// run one after another instead of in parallel: one test can't change the data another one is checking.
[assembly: Xunit.CollectionBehavior(DisableTestParallelization = true)]
