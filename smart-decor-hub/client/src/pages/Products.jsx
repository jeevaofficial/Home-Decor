import React, { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import productService from "../services/productService";
import ProductCard from "../components/ProductCard";
import Loader from "../components/Loader";
import { Search, SlidersHorizontal, ArrowUpDown } from "lucide-react";
import { BUSINESS } from "../constants/business";
import { useDebounce } from "../hooks/useDebounce";
import SEO from "../components/SEO";

const Products = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();

  // Search/Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedType, setSelectedType] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [maxPrice, setMaxPrice] = useState(150000);
  const [priceLimit] = useState(150000);
  const [recommendations, setRecommendations] = useState([]);

  const PRODUCT_TYPES_BY_CATEGORY = {
    "Mosquito Nets": ["Pleated", "Sliding", "Roller", "Magnetic"],
    Curtains: ["Blackout", "Sheer", "Eyelet", "Double Layer"],
    Blinds: ["Roller", "Zebra", "Venetian", "Vertical", "Bamboo", "PVC Panel"],
  };

  // Autocomplete states
  const [suggestions, setSuggestions] = useState({ products: [], categories: [] });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const debouncedQuery = useDebounce(searchQuery, 300);

  // Pagination states
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);

  useEffect(() => {
    document.title = `Products | ${BUSINESS.name}`;
    // Load categories once
    productService.getCategories().then(setCategories).catch(console.error);
    // Load recommendations once
    productService.getProducts({ limit: 3, isFeatured: true })
      .then((res) => setRecommendations(res.products || []))
      .catch(console.error);
  }, []);

  // Fetch live autocomplete suggestions
  useEffect(() => {
    if (debouncedQuery.trim().length > 1) {
      productService.getSearchSuggestions(debouncedQuery)
        .then(setSuggestions)
        .catch(console.error);
    } else {
      setSuggestions({ products: [], categories: [] });
    }
  }, [debouncedQuery]);

  // Click outside suggestions container to dismiss
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest(".search-container")) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("click", handleOutsideClick);
    return () => {
      document.removeEventListener("click", handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    const catParam = searchParams.get("category");
    if (catParam) {
      setSelectedCategory(catParam);
      setPage(1);
    }
  }, [searchParams]);

  const loadData = async () => {
    const reqId = (loadData._reqId = (loadData._reqId || 0) + 1);
    setLoading(true);
    try {
      const effectiveSearch =
        selectedType !== "All"
          ? `${selectedType} ${searchQuery}`.trim()
          : searchQuery.trim();
      const params = {
        page,
        limit: 9,
        sortBy,
        category: selectedCategory !== "All" ? selectedCategory : undefined,
        search: effectiveSearch || undefined,
        priceMax: maxPrice < priceLimit ? maxPrice : undefined,
        status: "Active",
      };
      const response = await productService.getProducts(params);
      if (reqId !== loadData._reqId) return; // Discard stale out-of-order responses
      setProducts(response.products || []);
      setTotalPages(response.totalPages || 1);
      setTotalProducts(response.totalProducts || 0);
    } catch (error) {
      if (reqId !== loadData._reqId) return;
      console.error("Error loading products:", error);
    } finally {
      if (reqId === loadData._reqId) setLoading(false);
    }
  };

  // Reload when filters change (including debounced search query)
  useEffect(() => {
    loadData();
  }, [page, selectedCategory, selectedType, sortBy, maxPrice, debouncedQuery]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadData();
  };

  const handleCategoryChange = (categoryName) => {
    setSelectedCategory(categoryName);
    setSelectedType("All");
    setPage(1);
    if (categoryName === "All") searchParams.delete("category");
    else searchParams.set("category", categoryName);
    setSearchParams(searchParams);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("All");
    setSelectedType("All");
    setSortBy("newest");
    setMaxPrice(priceLimit);
    setPage(1);
    setSearchParams({});
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      <SEO
        title={`Shop Custom Mosquito Nets, Curtains & Blinds | ${BUSINESS.name}`}
        description="Explore our catalog of custom-fitted mosquito nets, designer curtains, and motorized blinds. Perfect home decoration upgrades in Hosur."
        keywords="custom curtains Hosur, mosquito mesh Tamil Nadu, smart blinds, home window screens"
      />
      <div className="space-y-3">
        <span className="section-heading">Our Collection</span>
        <h1 className="font-bold text-3xl sm:text-4xl text-accent-charcoal">
          Mosquito Nets, Curtains & Blinds
        </h1>
        <p className="text-gray-600 text-sm sm:text-base max-w-2xl">
          Browse our complete range of home decor products. Filter by category to find the perfect
          solution for your home or office.
        </p>

        {/* Prominent Category Tabs */}
        <div className="flex flex-wrap gap-2 pt-2">
          <button
            type="button"
            onClick={() => handleCategoryChange("All")}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-all ${
              selectedCategory === "All"
                ? "bg-primary-700 text-white border-primary-700 shadow-sm"
                : "bg-white text-gray-600 border-gray-200 hover:border-primary-300 hover:text-primary-700"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => handleCategoryChange(cat.name)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-all ${
                selectedCategory.toLowerCase() === cat.name.toLowerCase()
                  ? "bg-primary-700 text-white border-primary-700 shadow-sm"
                  : "bg-white text-gray-600 border-gray-200 hover:border-primary-300 hover:text-primary-700"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Product-type chips for selected category */}
        {PRODUCT_TYPES_BY_CATEGORY[selectedCategory] && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mr-1">
              Type:
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedType("All");
                setPage(1);
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                selectedType === "All"
                  ? "bg-accent-charcoal text-white border-accent-charcoal"
                  : "bg-gray-50 text-gray-600 border-gray-200 hover:border-gray-400"
              }`}
            >
              All
            </button>
            {PRODUCT_TYPES_BY_CATEGORY[selectedCategory].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setSelectedType(type);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                  selectedType === type
                    ? "bg-accent-charcoal text-white border-accent-charcoal"
                    : "bg-gray-50 text-gray-600 border-gray-200 hover:border-gray-400"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 items-start">
        <aside className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm space-y-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-accent-charcoal flex items-center gap-2">
              <SlidersHorizontal size={18} className="text-primary-700" />
              Filters
            </h3>
            <button
              onClick={clearFilters}
              className="text-xs font-semibold text-primary-700 hover:underline"
            >
              Clear All
            </button>
          </div>

          <form onSubmit={handleSearchSubmit} className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Search
            </label>
            <div className="relative search-container">
              <Search className="absolute left-3 top-3 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Press Enter to search..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                className="w-full bg-accent-gray border border-gray-100 rounded-xl pl-9 pr-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none"
              />

              {/* Suggestions autocomplete dropdown */}
              {showSuggestions && (suggestions.products.length > 0 || suggestions.categories.length > 0) && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 overflow-hidden divide-y divide-gray-100 max-h-80 overflow-y-auto">
                  
                  {/* Category matches */}
                  {suggestions.categories.length > 0 && (
                    <div className="p-3 space-y-1">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2.5">Category Matches</span>
                      {suggestions.categories.map((c) => (
                        <button
                          key={c.slug}
                          type="button"
                          onClick={() => {
                            handleCategoryChange(c.name);
                            setShowSuggestions(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-gray-50 text-xs font-semibold text-accent-charcoal transition-colors block cursor-pointer"
                        >
                          🔍 Filter by {c.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Product matches */}
                  {suggestions.products.length > 0 && (
                    <div className="p-3 space-y-1">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-2.5">Product Matches</span>
                      {suggestions.products.map((p) => (
                        <Link
                          key={p._id}
                          to={`/products/${p._id}`}
                          onClick={() => setShowSuggestions(false)}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-gray-50 flex items-center gap-3 transition-colors block"
                        >
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-8 h-8 rounded-lg object-cover border border-gray-100 flex-shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h5 className="text-[11px] font-bold text-accent-charcoal truncate">{p.name}</h5>
                            <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider block leading-none">{p.brand}</span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </form>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-gray-400 block">
              Category
            </label>
            <div className="space-y-1">
              <button
                onClick={() => handleCategoryChange("All")}
                className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-all ${
                  selectedCategory === "All"
                    ? "bg-primary-50 text-primary-700 font-semibold"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat._id}
                  onClick={() => handleCategoryChange(cat.name)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-all ${
                    selectedCategory.toLowerCase() === cat.name.toLowerCase()
                      ? "bg-primary-50 text-primary-700 font-semibold"
                      : "text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-gray-400">
              <span>Max Price</span>
              <span className="text-primary-700">Rs. {maxPrice.toLocaleString("en-IN")}</span>
            </div>
            <input
              type="range"
              min="0"
              max={priceLimit}
              step="500"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(Number(e.target.value));
                setPage(1);
              }}
              className="w-full accent-primary-700 cursor-pointer"
            />
          </div>
        </aside>

        <main className="lg:col-span-3 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-center bg-white border border-gray-100 p-4 rounded-2xl shadow-sm gap-3">
            <span className="text-sm text-gray-500">
              Showing <strong className="text-accent-charcoal">{totalProducts}</strong>{" "}
              {totalProducts === 1 ? "product" : "products"}
            </span>
            <div className="flex items-center gap-2">
              <ArrowUpDown size={16} className="text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-sm font-medium text-accent-charcoal border-none focus:outline-none cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A-Z</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-20 flex justify-center items-center">
              <Loader />
            </div>
          ) : products.length > 0 ? (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((prod) => (
                  <ProductCard key={prod._id} product={prod} />
                ))}
              </div>

              {/* Pagination controls */}
              {totalPages > 1 && (
                <div className="flex justify-center items-center gap-2 pt-8">
                  <button
                    disabled={page === 1}
                    onClick={() => handlePageChange(page - 1)}
                    className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-accent-charcoal bg-white border border-gray-100 hover:border-gray-200 rounded-xl disabled:opacity-40 disabled:hover:border-gray-100 transition-all cursor-pointer"
                  >
                    Previous
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                    <button
                      key={pNum}
                      onClick={() => handlePageChange(pNum)}
                      className={`w-9 h-9 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                        page === pNum
                          ? "bg-primary-600 text-white shadow-md"
                          : "bg-white text-gray-500 border border-gray-100 hover:border-gray-200"
                      }`}
                    >
                      {pNum}
                    </button>
                  ))}

                  <button
                    disabled={page === totalPages}
                    onClick={() => handlePageChange(page + 1)}
                    className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-accent-charcoal bg-white border border-gray-100 hover:border-gray-200 rounded-xl disabled:opacity-40 disabled:hover:border-gray-100 transition-all cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-10">
              {/* Empty panel */}
              <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-gray-200 p-6 space-y-4 shadow-sm">
                <div className="w-14 h-14 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                  <Search size={26} />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-accent-charcoal">
                    {searchQuery || selectedCategory !== "All" || maxPrice < priceLimit
                      ? "No Matching Results"
                      : "No Products Listed Yet"}
                  </h3>
                  <p className="text-gray-400 text-xs mt-1 max-w-sm mx-auto">
                    {searchQuery || selectedCategory !== "All" || maxPrice < priceLimit
                      ? `We couldn't find any active products matching your current filters${searchQuery ? ` ("${searchQuery}")` : ""}. Try adjusting or clearing filters.`
                      : "Our catalog is currently being updated. Products added from the Admin Panel will appear here automatically. You can also request a custom quote."}
                  </p>
                </div>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={() => {
                      setSearchQuery("");
                      loadData();
                    }}
                    className="btn-primary text-xs py-2.5 px-6 rounded-full cursor-pointer"
                  >
                    Clear Search Query
                  </button>
                  <button
                    onClick={clearFilters}
                    className="bg-gray-100 hover:bg-gray-200 text-accent-charcoal text-xs font-bold py-2.5 px-6 rounded-full transition-colors cursor-pointer"
                  >
                    Reset All Filters
                  </button>
                </div>
              </div>

              {/* Recommendations */}
              {recommendations.length > 0 && (
                <div className="space-y-5">
                  <div className="border-b border-gray-100 pb-3">
                    <h4 className="font-bold text-sm text-accent-charcoal">Featured Recommendations</h4>
                    <p className="text-[10px] text-gray-400 font-semibold mt-0.5">Explore some of our most popular home decor solutions.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    {recommendations.map((prod) => (
                      <ProductCard key={prod._id} product={prod} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Products;
