import React from 'react';
import { X, MapPin, ShieldCheck, Star } from 'lucide-react';
import type { Product, Seller } from '../types';
import { ProductCard } from './ProductCard';

interface SellerStorefrontModalProps {
  seller: Seller | null;
  products: Product[];
  lang: 'en' | 'ta';
  wishlistIds: number[];
  compareList: Product[];
  onClose: () => void;
  onToggleWishlist: (id: number) => void;
  onToggleCompare: (p: Product) => void;
  onAddToCart: (p: Product) => void;
  onViewProduct: (p: Product) => void;
}

export const SellerStorefrontModal: React.FC<SellerStorefrontModalProps> = ({
  seller,
  products,
  lang,
  wishlistIds,
  compareList,
  onClose,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onViewProduct,
}) => {
  if (!seller) return null;
  const sellerProducts = products.filter((p) => p.sellerId === seller.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={seller.businessName}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#DED4C1] bg-[#F5F0E6] p-6 text-[#171717] shadow-2xl dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close kitchen storefront"
          className="absolute right-4 top-4 rounded-lg p-1.5 hover:bg-white dark:hover:bg-[#202020]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col gap-4 rounded-2xl border border-[#DED4C1] bg-white p-5 sm:flex-row sm:items-center dark:border-[#2E2E2E] dark:bg-[#202020]">
          <img
            src={
              seller.avatarUrl || '/src/assets/images/chef_home_kitchen_portrait_1797527659806.jpg'
            }
            alt={seller.businessName}
            referrerPolicy="no-referrer"
            className="h-20 w-20 rounded-xl object-cover"
          />
          <div className="flex-1">
            <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              {seller.businessName}
            </h2>
            <p className="mt-1 text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">{seller.bio}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#171717]/75 dark:text-[#F5F0E6]/75">
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#D4AF37]" />
                {seller.address}
              </span>
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
                FSSAI {seller.fssaiNumber}
              </span>
              <span className="font-mono-num flex items-center gap-1 font-semibold">
                <Star className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                {seller.rating.toFixed(1)} · Min Order ₹{seller.minOrderAmount}
              </span>
            </div>
          </div>
        </div>

        <h3 className="font-display mt-6 mb-4 text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          Kitchen Menu ({sellerProducts.length})
        </h3>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sellerProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              lang={lang}
              isWishlisted={wishlistIds.includes(p.id)}
              isCompared={compareList.some((c) => c.id === p.id)}
              onToggleWishlist={onToggleWishlist}
              onToggleCompare={onToggleCompare}
              onAddToCart={onAddToCart}
              onViewDetails={(prod) => {
                onClose();
                onViewProduct(prod);
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

interface CompareModalProps {
  open: boolean;
  items: Product[];
  onClose: () => void;
  onRemove: (id: number) => void;
  onAddToCart: (p: Product) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  items,
  onClose,
  onRemove,
  onAddToCart,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare food products"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] shadow-2xl dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close comparison"
          className="absolute right-4 top-4 rounded-lg p-1.5 hover:bg-[#F5F0E6] dark:hover:bg-[#171717]"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
          Product &amp; Nutrition Comparison
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#DED4C1] dark:border-[#2E2E2E]">
                <th className="py-2 pr-4 font-semibold">Metric</th>
                {items.map((p) => (
                  <th key={p.id} className="min-w-[180px] py-2 pr-4 font-semibold">
                    <div className="flex items-center justify-between gap-2">
                      <span>{p.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemove(p.id)}
                        className="text-xs text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DED4C1]/60 font-mono-num dark:divide-[#2E2E2E]">
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Price</td>
                {items.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4 font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                    ₹{p.discountPrice ?? p.price}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Calories</td>
                {items.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.calories} kcal
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Protein</td>
                {items.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4 font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                    {p.proteinGrams}g
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Carbs / Fat</td>
                {items.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    {p.carbsGrams}g / {p.fatGrams}g
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Seller</td>
                {items.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4 font-sans text-xs">
                    {p.sellerName} ({p.rating.toFixed(1)}★)
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans font-medium">Action</td>
                {items.map((p) => (
                  <td key={p.id} className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => onAddToCart(p)}
                      className="rounded-xl bg-[#D4AF37] px-3 py-1.5 font-sans text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
                    >
                      Add to Cart
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
