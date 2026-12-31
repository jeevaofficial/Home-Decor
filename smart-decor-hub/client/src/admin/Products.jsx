import React, { useState, useEffect } from "react";
import productService from "../services/productService";
import Loader from "../components/Loader";
import { formatPrice } from "../utils/formatPrice";
import { Plus, Pencil, Trash2, X, Upload, Check, AlertCircle } from "lucide-react";

const Products = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price: "",
    description: "",
    stock: "",
    image: "",
    images: [],
    brand: "BEST HOME DECORS",
    discount: "",
    sku: "",
    isFeatured: false,
    status: "Active",
    features: "",
  });

  // Specifications state
  const [specs, setSpecs] = useState([]);

  // Upload States
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Error/Alert states
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const prodData = await productService.getProducts();
      const catData = await productService.getCategories();
      setProducts(prodData.products || []);
      setCategories(catData);
    } catch (err) {
      setError("Failed to load catalog data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleMultipleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploading(true);
    setUploadSuccess(false);
    setError("");

    try {
      const data = await productService.uploadMultipleImages(files);
      setFormData((prev) => {
        const updatedImages = [...(prev.images || []), ...data.imageUrls];
        return {
          ...prev,
          images: updatedImages,
          image: prev.image || data.imageUrls[0] || "",
        };
      });
      setUploadSuccess(true);
    } catch (err) {
      setError(err.response?.data?.message || "Multiple image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = (index) => {
    setFormData((prev) => {
      const updated = (prev.images || []).filter((_, idx) => idx !== index);
      return {
        ...prev,
        images: updated,
        image: prev.image === prev.images[index] ? (updated[0] || "") : prev.image,
      };
    });
  };

  // Specs management handlers
  const addSpecRow = () => setSpecs([...specs, { key: "", val: "" }]);
  const removeSpecRow = (index) => setSpecs(specs.filter((_, idx) => idx !== index));
  const handleSpecChange = (index, field, value) => {
    const updated = [...specs];
    updated[index][field] = value;
    setSpecs(updated);
  };

  const handleEdit = (product) => {
    setEditingId(product._id);
    setFormData({
      name: product.name,
      category: product.category,
      price: product.price,
      description: product.description,
      stock: product.stock,
      image: product.image || "",
      images: product.images || [],
      brand: product.brand || "BEST HOME DECORS",
      discount: product.discount || "",
      sku: product.sku || "",
      isFeatured: product.isFeatured || false,
      status: product.status || "Active",
      features: (product.features || []).join(", "),
    });
    setSpecs(Object.entries(product.specifications || {}).map(([key, val]) => ({ key, val })));
    setUploadSuccess(product.image ? true : false);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) return;

    setError("");
    setSuccessMsg("");
    try {
      await productService.deleteProduct(id);
      setSuccessMsg("Product deleted successfully.");
      loadData();
    } catch (err) {
      setError("Failed to delete product.");
    }
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: "",
      category: "",
      price: "",
      description: "",
      stock: "",
      image: "",
      images: [],
      brand: "BEST HOME DECORS",
      discount: "",
      sku: "",
      isFeatured: false,
      status: "Active",
      features: "",
    });
    setSpecs([]);
    setUploadSuccess(false);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);

    const specMap = {};
    specs.forEach((s) => {
      if (s.key.trim() && s.val.trim()) {
        specMap[s.key.trim()] = s.val.trim();
      }
    });

    const payload = {
      name: formData.name,
      category: formData.category,
      price: Number(formData.price),
      description: formData.description,
      stock: Number(formData.stock) || 0,
      image: formData.image,
      images: formData.images,
      brand: formData.brand,
      discount: formData.discount ? Number(formData.discount) : 0,
      sku: formData.sku,
      isFeatured: formData.isFeatured,
      status: formData.status,
      features: formData.features,
      specifications: specMap,
    };

    try {
      if (editingId) {
        await productService.updateProduct(editingId, payload);
        setSuccessMsg("Product updated successfully.");
      } else {
        await productService.createProduct(payload);
        setSuccessMsg("Product added successfully.");
      }
      handleCloseForm();
      loadData();
    } catch (err) {
      const msg = err.response?.data?.errors?.[0] || err.response?.data?.message || "Failed to save product.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <Loader fullPage />;
  }

  return (
    <div className="p-4 sm:p-8 space-y-6">
      {/* Title block */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-sm gap-4">
        <div className="space-y-1">
          <h1 className="font-bold text-2xl text-accent-charcoal">Manage Products</h1>
          <p className="text-gray-500 text-sm">Add, edit or remove products from the showroom catalog.</p>
        </div>

        <button
          onClick={() => setShowForm(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white font-semibold text-xs uppercase tracking-wider py-3 px-6 rounded-full shadow-md flex items-center gap-1.5 transition-all"
        >
          <Plus size={16} />
          Add Product
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-2xl flex items-center gap-2">
          <AlertCircle size={18} />
          {error}
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-4 rounded-2xl flex items-center gap-2">
          <Check size={18} />
          {successMsg}
        </div>
      )}

      {/* Product Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-accent-charcoal bg-opacity-60 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 relative border border-gray-100 shadow-2xl max-h-[90vh] flex flex-col">
            <button
              onClick={handleCloseForm}
              className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 focus:outline-none"
            >
              <X size={22} />
            </button>

            <div className="space-y-1">
              <h3 className="font-sans font-bold text-lg text-accent-charcoal">
                {editingId ? "Edit Decor Product" : "Add New Decor Product"}
              </h3>
              <p className="text-gray-400 text-xs font-light font-sans">Provide all specs and options below.</p>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto pr-2 space-y-4 max-h-[65vh]">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-center gap-2">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Row 1 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Name</label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Premium Velvet Curtains"
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Category</label>
                  <select
                    name="category"
                    required
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {categories.length === 0 && (
                    <p className="text-[10px] text-amber-700">
                      No categories yet — create one in Categories first.
                    </p>
                  )}
                </div>
              </div>

              {/* Row 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Brand</label>
                  <input
                    type="text"
                    name="brand"
                    value={formData.brand}
                    onChange={handleInputChange}
                    placeholder="BEST HOME DECORS"
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">SKU Code</label>
                  <input
                    type="text"
                    name="sku"
                    required
                    value={formData.sku}
                    onChange={handleInputChange}
                    placeholder="BHD-MOS-001"
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Price (Rs.)</label>
                  <input
                    type="number"
                    name="price"
                    required
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={handleInputChange}
                    placeholder="499.00"
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Discount (%)</label>
                  <input
                    type="number"
                    name="discount"
                    min="0"
                    max="100"
                    value={formData.discount}
                    onChange={handleInputChange}
                    placeholder="10"
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Stock Count</label>
                  <input
                    type="number"
                    name="stock"
                    min="0"
                    value={formData.stock}
                    onChange={handleInputChange}
                    placeholder="12"
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Product Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
              </div>

              {/* Checkboxes / Featured */}
              <div className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  name="isFeatured"
                  id="isFeatured"
                  checked={formData.isFeatured}
                  onChange={handleInputChange}
                  className="rounded text-primary-600 focus:ring-primary-500 h-4 w-4"
                />
                <label htmlFor="isFeatured" className="text-xs font-semibold text-gray-600 select-none">
                  Display as Featured Product on Homepage
                </label>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Description</label>
                <textarea
                  name="description"
                  required
                  rows="3"
                  value={formData.description}
                  onChange={handleInputChange}
                  placeholder="Detailed description of materials, colors, and styling dimensions..."
                  className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none resize-none"
                ></textarea>
              </div>

              {/* Features (Comma Separated) */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Features (Comma Separated)</label>
                <input
                  type="text"
                  name="features"
                  value={formData.features}
                  onChange={handleInputChange}
                  placeholder="UV protection, Waterproof, Eco-friendly material"
                  className="w-full bg-accent-cream border border-gray-100 rounded-xl px-4 py-2.5 text-xs focus:border-primary-500 focus:outline-none"
                />
              </div>

              {/* Specifications Map */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Specifications</label>
                  <button
                    type="button"
                    onClick={addSpecRow}
                    className="text-[10px] font-bold text-primary-600 hover:text-primary-700 flex items-center gap-1"
                  >
                    <Plus size={12} /> Add Specification
                  </button>
                </div>
                {specs.length > 0 && (
                  <div className="space-y-2">
                    {specs.map((spec, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <input
                          type="text"
                          placeholder="Property (e.g. Material)"
                          value={spec.key}
                          onChange={(e) => handleSpecChange(idx, "key", e.target.value)}
                          className="flex-1 bg-accent-cream border border-gray-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary-500"
                        />
                        <input
                          type="text"
                          placeholder="Value (e.g. Polyester)"
                          value={spec.val}
                          onChange={(e) => handleSpecChange(idx, "val", e.target.value)}
                          className="flex-1 bg-accent-cream border border-gray-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary-500"
                        />
                        <button
                          type="button"
                          onClick={() => removeSpecRow(idx)}
                          className="text-red-500 hover:text-red-700 p-1.5"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Image Upload Component */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">Product Images (Max 5)</label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center justify-center gap-1.5 bg-accent-cream hover:bg-gray-100 border border-gray-200 text-gray-600 hover:text-accent-charcoal text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer transition-all">
                    <Upload size={16} />
                    {uploading ? "Uploading..." : "Select Files"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleMultipleFileUpload}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                  {uploadSuccess && (
                    <span className="text-xs text-emerald-600 flex items-center gap-1">
                      <Check size={16} /> Linked
                    </span>
                  )}
                </div>

                {/* Preview Image Grid */}
                {formData.images && formData.images.length > 0 && (
                  <div className="grid grid-cols-5 gap-2 mt-2">
                    {formData.images.map((img, idx) => (
                      <div key={idx} className="relative w-full aspect-square rounded-xl overflow-hidden border border-gray-100 shadow-sm group">
                        <img
                          src={img}
                          alt="Thumbnail Preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(idx)}
                          className="absolute inset-0 bg-black bg-opacity-40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={uploading || submitting}
                className="w-full bg-primary-600 hover:bg-primary-700 text-white font-semibold text-xs uppercase tracking-wider py-3.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center disabled:opacity-70 mt-2"
              >
                {submitting
                  ? (editingId ? "Updating..." : "Publishing...")
                  : (editingId ? "Update Product" : "Publish Product")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Products list table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        {products.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase tracking-wider bg-gray-50 bg-opacity-40">
                  <th className="p-5 font-semibold">Preview</th>
                  <th className="p-5 font-semibold">Name / SKU</th>
                  <th className="p-5 font-semibold">Brand</th>
                  <th className="p-5 font-semibold">Category</th>
                  <th className="p-5 font-semibold">Price / Disc.</th>
                  <th className="p-5 font-semibold">Stock</th>
                  <th className="p-5 font-semibold">Status</th>
                  <th className="p-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50">
                    <td className="p-5">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-50 border border-gray-100 flex-shrink-0">
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-primary-50 text-[10px] font-bold text-primary-300 flex items-center justify-center uppercase">
                            N/A
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="p-5 font-medium text-accent-charcoal">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{p.name}</span>
                        {(p.sku || "").toUpperCase().startsWith("SAMPLE-") && (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                            Sample
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-gray-400 mt-0.5 uppercase tracking-wide">SKU: {p.sku || "N/A"}</div>
                    </td>
                    <td className="p-5 text-gray-500">{p.brand || "BEST HOME DECORS"}</td>
                    <td className="p-5 text-gray-500">{p.category}</td>
                    <td className="p-5">
                      <div className="font-bold text-accent-charcoal">{formatPrice(p.price)}</div>
                      {p.discount > 0 && (
                        <div className="text-[10px] text-primary-600 font-semibold">{p.discount}% OFF</div>
                      )}
                    </td>
                    <td className="p-5">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wide border ${
                        p.stock > 0
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                          : "bg-red-50 text-red-700 border-red-100"
                      }`}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="p-5">
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] uppercase tracking-wide border ${
                        p.status === "Active"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                          : p.status === "Draft"
                          ? "bg-yellow-50 text-yellow-700 border-yellow-100"
                          : "bg-gray-50 text-gray-700 border-gray-100"
                      }`}>
                        {p.status || "Active"}
                      </span>
                    </td>
                    <td className="p-5 text-right">
                      <div className="flex items-center justify-end gap-2.5">
                        <button
                          onClick={() => handleEdit(p)}
                          title="Edit Product"
                          className="p-2 text-gray-400 hover:text-primary-600 bg-gray-50 hover:bg-primary-50 border border-gray-100 hover:border-primary-100 rounded-xl transition-colors"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(p._id)}
                          title="Delete Product"
                          className="p-2 text-gray-400 hover:text-red-600 bg-gray-50 hover:bg-red-50 border border-gray-100 hover:border-red-100 rounded-xl transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-20">
            <p className="text-gray-400 text-sm">No products listed in showroom yet.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Products;
