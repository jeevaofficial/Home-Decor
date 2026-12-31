import React, { useEffect, useState } from "react";
import API from "../services/api";
import productService from "../services/productService";
import Loader from "../components/Loader";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Upload,
  Check,
  AlertCircle,
  Tag,
  Power,
  Eye,
  Calendar,
} from "lucide-react";

const toLocalDatetimeInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const defaultForm = () => {
  const start = new Date();
  const end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return {
    title: "",
    description: "",
    bannerImage: "",
    discountType: "PERCENTAGE",
    discountValue: "",
    minOrderAmount: "",
    maxDiscountAmount: "",
    startDate: toLocalDatetimeInput(start),
    endDate: toLocalDatetimeInput(end),
    status: "Active",
    showOnHomepage: true,
    terms: "",
    categoryIds: [],
    productIds: [],
  };
};

const Offers = () => {
  const [offers, setOffers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(defaultForm);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const [offersRes, catsData, prodsData] = await Promise.all([
        API.get("/offers"),
        productService.getCategories(),
        productService.getProducts({ limit: 100 }),
      ]);
      setOffers(offersRes.data || []);
      setCategories(catsData || []);
      setProducts(prodsData?.products || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load offers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "Offers & Promotions | Admin";
    loadData();
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const toggleSelection = (field, id) => {
    setFormData((prev) => {
      const exists = prev[field].includes(id);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== id) : [...prev[field], id],
      };
    });
  };

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const data = await productService.uploadImage(file);
      setFormData((prev) => ({ ...prev, bannerImage: data.imageUrl }));
    } catch (err) {
      setError(err.response?.data?.message || "Banner upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setFormData(defaultForm());
    setShowPreview(false);
    setError("");
    setShowForm(true);
  };

  const openEdit = (offer) => {
    setEditingId(offer._id);
    setFormData({
      title: offer.title || "",
      description: offer.description || "",
      bannerImage: offer.bannerImage || "",
      discountType: offer.discountType || "PERCENTAGE",
      discountValue: offer.discountValue ?? "",
      minOrderAmount: offer.minOrderAmount ?? "",
      maxDiscountAmount: offer.maxDiscountAmount ?? "",
      startDate: toLocalDatetimeInput(offer.startDate),
      endDate: toLocalDatetimeInput(offer.endDate),
      status: offer.storedStatus || offer.status || "Draft",
      showOnHomepage: Boolean(offer.showOnHomepage),
      terms: offer.terms || "",
      categoryIds: (offer.categories || []).map((c) => c._id || c.id),
      productIds: (offer.products || []).map((p) => p._id || p.id),
    });
    setShowPreview(false);
    setError("");
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);

    const payload = {
      ...formData,
      discountValue: Number(formData.discountValue),
      minOrderAmount: formData.minOrderAmount === "" ? null : Number(formData.minOrderAmount),
      maxDiscountAmount:
        formData.maxDiscountAmount === "" ? null : Number(formData.maxDiscountAmount),
      startDate: new Date(formData.startDate).toISOString(),
      endDate: new Date(formData.endDate).toISOString(),
    };

    try {
      if (editingId) {
        await API.put(`/offers/${editingId}`, payload);
        setSuccessMsg("Offer updated successfully.");
      } else {
        await API.post("/offers", payload);
        setSuccessMsg("Offer created successfully.");
      }
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save offer.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (offer) => {
    setError("");
    setSuccessMsg("");
    try {
      await API.put(`/offers/${offer._id}/toggle`);
      setSuccessMsg(
        offer.status === "Active" ? "Offer deactivated." : "Offer activated."
      );
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to change offer status.");
    }
  };

  const handleDelete = async (offer) => {
    if (!window.confirm(`Delete offer "${offer.title}"?`)) return;
    setError("");
    setSuccessMsg("");
    try {
      await API.delete(`/offers/${offer._id}`);
      setSuccessMsg("Offer deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete offer.");
    }
  };

  const badgeClass = (status) => {
    if (status === "Active") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "Expired") return "bg-red-50 text-red-700 border-red-200";
    if (status === "Draft") return "bg-amber-50 text-amber-700 border-amber-200";
    return "bg-gray-100 text-gray-600 border-gray-200";
  };

  const formatDiscountText = (type, val) =>
    type === "PERCENTAGE"
      ? `${val || 0}% OFF`
      : `Rs. ${Number(val || 0).toLocaleString("en-IN")} OFF`;

  if (loading) return <Loader fullPage />;

  return (
    <div className="p-4 sm:p-8 space-y-6 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-6 sm:p-8 rounded-3xl border border-gray-100 shadow-sm gap-4">
        <div className="space-y-1">
          <h1 className="font-bold text-2xl text-accent-charcoal flex items-center gap-2">
            <Tag size={22} className="text-primary-700" />
            Offers & Promotions
          </h1>
          <p className="text-gray-500 text-sm">
            Create and control homepage promotions and checkout discounts dynamically.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="bg-primary-700 hover:bg-primary-800 text-white font-semibold text-xs uppercase tracking-wider py-3 px-6 rounded-full shadow-md flex items-center gap-1.5"
        >
          <Plus size={16} /> Create Offer
        </button>
      </div>

      {error && !showForm && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-2xl flex items-center gap-2">
          <AlertCircle size={18} /> {error}
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-4 rounded-2xl flex items-center gap-2">
          <Check size={18} /> {successMsg}
        </div>
      )}

      {/* Offers Table */}
      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm overflow-hidden">
        {offers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase tracking-wider bg-gray-50/60">
                  <th className="p-4">Offer</th>
                  <th className="p-4">Discount</th>
                  <th className="p-4">Validity</th>
                  <th className="p-4">Homepage</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {offers.map((offer) => (
                  <tr key={offer._id} className="hover:bg-gray-50/60">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-10 rounded-lg overflow-hidden bg-primary-50 border border-gray-100 flex-shrink-0 flex items-center justify-center">
                          {offer.bannerImage ? (
                            <img
                              src={offer.bannerImage}
                              alt={offer.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Tag size={14} className="text-primary-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-accent-charcoal truncate">
                            {offer.title}
                          </div>
                          <div className="text-[10px] text-gray-400 truncate max-w-xs">
                            {offer.categories?.length
                              ? `Categories: ${offer.categories.map((c) => c.name).join(", ")}`
                              : offer.products?.length
                              ? `${offer.products.length} selected product(s)`
                              : "All eligible products"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-black text-primary-700 whitespace-nowrap">
                      {formatDiscountText(offer.discountType, offer.discountValue)}
                      {offer.maxDiscountAmount > 0 && (
                        <span className="block text-[10px] font-medium text-gray-400">
                          Max Rs. {Number(offer.maxDiscountAmount).toLocaleString("en-IN")}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-gray-500 whitespace-nowrap">
                      <div>{new Date(offer.startDate).toLocaleDateString("en-IN")}</div>
                      <div className="text-[10px] text-gray-400">
                        to {new Date(offer.endDate).toLocaleDateString("en-IN")}
                      </div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          offer.showOnHomepage
                            ? "bg-blue-50 text-blue-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {offer.showOnHomepage ? "Shown" : "Hidden"}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeClass(
                          offer.status
                        )}`}
                      >
                        {offer.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggle(offer)}
                          title={offer.status === "Active" ? "Deactivate" : "Activate"}
                          className="p-2 text-gray-500 hover:text-primary-700 bg-gray-50 hover:bg-primary-50 border border-gray-100 rounded-xl transition-colors"
                        >
                          <Power size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(offer)}
                          title="Edit Offer"
                          className="p-2 text-gray-500 hover:text-primary-700 bg-gray-50 hover:bg-primary-50 border border-gray-100 rounded-xl transition-colors"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(offer)}
                          title="Delete Offer"
                          className="p-2 text-gray-500 hover:text-red-600 bg-gray-50 hover:bg-red-50 border border-gray-100 rounded-xl transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-20 space-y-2">
            <Tag size={36} className="text-gray-300 mx-auto" />
            <p className="font-bold text-accent-charcoal">No Offers Created Yet</p>
            <p className="text-xs text-gray-400">
              Create your first promotion to display it on the homepage and checkout.
            </p>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 relative shadow-2xl border border-gray-100 max-h-[92vh] flex flex-col">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="absolute top-6 right-6 text-gray-400 hover:text-gray-700"
            >
              <X size={22} />
            </button>

            <div className="flex items-center justify-between pr-8 mb-4">
              <div>
                <h2 className="font-bold text-lg text-accent-charcoal">
                  {editingId ? "Edit Offer" : "Create New Offer"}
                </h2>
                <p className="text-xs text-gray-400">
                  Discounts are validated server-side and never stacked.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview((p) => !p)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-700 bg-primary-50 border border-primary-100 px-3 py-1.5 rounded-full"
              >
                <Eye size={13} /> {showPreview ? "Back to Form" : "Preview"}
              </button>
            </div>

            {showPreview ? (
              <div className="overflow-y-auto py-4">
                <div className="max-w-sm mx-auto bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-lg">
                  <div className="relative aspect-[16/9] bg-gradient-to-br from-primary-700 to-accent-charcoal">
                    {formData.bannerImage ? (
                      <img
                        src={formData.bannerImage}
                        alt={formData.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white font-extrabold text-xl">
                        {formatDiscountText(formData.discountType, formData.discountValue)}
                      </div>
                    )}
                    <span className="absolute top-3 left-3 bg-primary-600 text-white text-xs font-black uppercase px-3 py-1 rounded-full">
                      {formatDiscountText(formData.discountType, formData.discountValue)}
                    </span>
                  </div>
                  <div className="p-5 space-y-2">
                    <h3 className="font-bold text-lg text-accent-charcoal">
                      {formData.title || "Offer Title"}
                    </h3>
                    <p className="text-xs text-gray-600">
                      {formData.description || "Offer description preview."}
                    </p>
                    <div className="flex items-center gap-1 text-[11px] text-gray-500 pt-2">
                      <Calendar size={12} className="text-primary-700" />
                      Valid until{" "}
                      {formData.endDate
                        ? new Date(formData.endDate).toLocaleDateString("en-IN")
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="overflow-y-auto pr-2 space-y-4 text-xs"
              >
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl flex items-center gap-2">
                    <AlertCircle size={16} /> {error}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-bold uppercase text-gray-500">Offer Title *</label>
                  <input
                    type="text"
                    name="title"
                    required
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="e.g. Festive Blinds Offer"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold uppercase text-gray-500">Description</label>
                  <textarea
                    name="description"
                    rows="2"
                    value={formData.description}
                    onChange={handleChange}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary-500 resize-none"
                  />
                </div>

                {/* Banner Upload */}
                <div className="space-y-2">
                  <label className="font-bold uppercase text-gray-500 block">
                    Promotional Banner Image
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 px-4 py-2 rounded-xl font-semibold cursor-pointer">
                      <Upload size={14} /> {uploading ? "Uploading..." : "Upload Banner"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleBannerUpload}
                        className="hidden"
                      />
                    </label>
                    {formData.bannerImage && (
                      <img
                        src={formData.bannerImage}
                        alt="Banner preview"
                        className="w-24 h-12 rounded-lg object-cover border border-gray-200"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">Discount Type *</label>
                    <select
                      name="discountType"
                      value={formData.discountType}
                      onChange={handleChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    >
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FIXED">Fixed Amount (Rs.)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">Discount Value *</label>
                    <input
                      type="number"
                      name="discountValue"
                      required
                      min="0.01"
                      step="0.01"
                      max={formData.discountType === "PERCENTAGE" ? "100" : undefined}
                      value={formData.discountValue}
                      onChange={handleChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">
                      Min Order Amount (Optional)
                    </label>
                    <input
                      type="number"
                      name="minOrderAmount"
                      min="0"
                      value={formData.minOrderAmount}
                      onChange={handleChange}
                      placeholder="e.g. 2000"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">
                      Max Discount Cap (Optional)
                    </label>
                    <input
                      type="number"
                      name="maxDiscountAmount"
                      min="1"
                      value={formData.maxDiscountAmount}
                      onChange={handleChange}
                      placeholder="e.g. 1000"
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">Start Date & Time *</label>
                    <input
                      type="datetime-local"
                      name="startDate"
                      required
                      value={formData.startDate}
                      onChange={handleChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">Expiry Date & Time *</label>
                    <input
                      type="datetime-local"
                      name="endDate"
                      required
                      value={formData.endDate}
                      onChange={handleChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="space-y-1">
                    <label className="font-bold uppercase text-gray-500">Status</label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleChange}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 pt-5 font-semibold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      name="showOnHomepage"
                      checked={formData.showOnHomepage}
                      onChange={handleChange}
                      className="h-4 w-4 accent-primary-700"
                    />
                    Show on Homepage
                  </label>
                </div>

                {/* Eligible Categories */}
                <div className="space-y-1.5">
                  <label className="font-bold uppercase text-gray-500 block">
                    Applicable Categories (leave empty for all)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                      <label
                        key={cat._id}
                        className={`px-3 py-1.5 rounded-full border cursor-pointer font-semibold ${
                          formData.categoryIds.includes(cat._id)
                            ? "bg-primary-700 text-white border-primary-700"
                            : "bg-gray-50 text-gray-600 border-gray-200"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={formData.categoryIds.includes(cat._id)}
                          onChange={() => toggleSelection("categoryIds", cat._id)}
                        />
                        {cat.name}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Eligible Products */}
                {products.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="font-bold uppercase text-gray-500 block">
                      Applicable Products (optional)
                    </label>
                    <div className="max-h-32 overflow-y-auto border border-gray-200 rounded-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-gray-50/50">
                      {products.map((prod) => (
                        <label
                          key={prod._id}
                          className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={formData.productIds.includes(prod._id)}
                            onChange={() => toggleSelection("productIds", prod._id)}
                            className="accent-primary-700"
                          />
                          <span className="truncate">{prod.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-bold uppercase text-gray-500">
                    Terms & Conditions (Optional)
                  </label>
                  <textarea
                    name="terms"
                    rows="2"
                    value={formData.terms}
                    onChange={handleChange}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary-500 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={uploading || submitting}
                  className="w-full bg-primary-700 hover:bg-primary-800 text-white font-bold uppercase tracking-wider py-3 rounded-xl shadow-md disabled:opacity-60"
                >
                  {submitting ? "Saving..." : editingId ? "Update Offer" : "Publish Offer"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Offers;
