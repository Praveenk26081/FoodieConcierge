import React, { useState } from 'react';
import { Heart, Minus, Plus, Scale, Star, Utensils } from 'lucide-react';
import type { Product } from '../types';

interface ProductCardProps {
  product: Product;
  lang: 'en' | 'ta';
  cartQuantity?: number;
  isWishlisted: boolean;
  isCompared: boolean;
  onToggleWishlist: (productId: number) => void;
  onToggleCompare: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onUpdateCartQty?: (productId: number, qty: number) => void;
  onViewDetails: (product: Product) => void;
}

export function resolveDishImage(product: Product): string {
  const lower = `${product.name} ${product.categorySlug}`.toLowerCase();
  if (lower.includes('smoothie') || lower.includes('chocolate') || lower.includes('dessert')) {
    return '/src/assets/images/dish_artisan_chocolate_elixir_1797582058658.jpg';
  }
  if (lower.includes('paneer') || lower.includes('millet') || lower.includes('risotto') || lower.includes('pongal')) {
    return '/src/assets/images/dish_saffron_herb_platter_1797582056753.jpg';
  }
  return product.imageUrl;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  lang,
  cartQuantity = 0,
  isWishlisted,
  isCompared,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onUpdateCartQty,
  onViewDetails,
}) => {
  const [imgError, setImgError] = useState(false);
  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount = Boolean(product.discountPrice && product.discountPrice < product.price);
  const outOfStock = !product.isAvailable || product.stockQty <= 0;
  const displayImg = resolveDishImage(product);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#DED4C1] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/60 hover:shadow-lg dark:border-[#2E2E2E] dark:bg-[#202020] dark:hover:border-[#D4AF37]/50">
      {/* Product Image Zone (65%+ visual weight) */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE9DC] dark:bg-[#171717]">
        {!imgError ? (
          <img
            src={displayImg}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#202020] to-[#171717] p-4 text-center">
            <Utensils className="h-8 w-8 text-[#D4AF37]" />
            <span className="mt-2 text-xs font-medium text-[#F5F0E6]/80">
              {product.name}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/55 to-transparent" />

        <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleCompare(product)}
            aria-label={`Compare ${product.name}`}
            title="Compare nutrition & price"
            className={`rounded-lg p-1.5 backdrop-blur-sm transition-colors ${
              isCompared
                ? 'bg-[#D4AF37] text-[#171717]'
                : 'bg-black/65 text-[#F5F0E6] hover:bg-black/85'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={`${isWishlisted ? 'Remove' : 'Add'} ${product.name} ${isWishlisted ? 'from' : 'to'} wishlist`}
            className="rounded-lg bg-black/65 p-1.5 text-[#F5F0E6] backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <Heart
              className={`h-3.5 w-3.5 ${
                isWishlisted ? 'fill-[#D4AF37] text-[#D4AF37]' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Content Zone — Clean unboxed metadata, Dish Title, Culinary Description, Price & Stepper */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
          <span className="truncate font-medium">
            {product.categoryName} · {product.isVeg ? 'Veg' : 'Non-Veg'}
          </span>
          <span className="font-mono-num flex shrink-0 items-center gap-1 font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
            <Star className="h-3 w-3 fill-[#D4AF37] text-[#D4AF37]" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onViewDetails(product)}
          className="font-display mt-1.5 text-left text-lg font-semibold leading-snug text-[#171717] transition-colors hover:text-[#8B6B15] dark:text-[#F5F0E6] dark:hover:text-[#D4AF37]"
        >
          {lang === 'ta' && product.nameTa ? product.nameTa : product.name}
        </button>

        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#57534E] dark:text-[#B8B2A6]">
          {product.description}
        </p>

        <p className="mt-2 text-[11px] text-[#6E675C] dark:text-[#8E8A82]">
          {product.sellerName} · {product.deliveryEstMins} min
        </p>

        <div className="font-mono-num mt-1.5 flex items-center gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
          <span>{product.calories} kcal</span>
          <span aria-hidden="true">·</span>
          <span>{product.proteinGrams}g protein</span>
          {product.isSurplusOffer && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                Surplus Saver
              </span>
            </>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#EFE9DC] pt-3.5 dark:border-[#2E2E2E]">
          <div className="font-mono-num flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-[#171717] dark:text-[#D4AF37]">
              ₹{effectivePrice}
            </span>
            {hasDiscount && (
              <span className="text-xs text-[#57534E]/60 line-through dark:text-[#A8A29E]/50">
                ₹{product.price}
              </span>
            )}
          </div>

          {cartQuantity > 0 && onUpdateCartQty ? (
            <div className="flex items-center gap-1 rounded-lg border border-[#D4AF37] bg-[#D4AF37]/12 p-0.5">
              <button
                type="button"
                aria-label={`Decrease ${product.name} quantity`}
                onClick={() => onUpdateCartQty(product.id, cartQuantity - 1)}
                className="rounded-md p-1.5 text-[#171717] hover:bg-[#D4AF37] hover:text-[#171717] dark:text-[#D4AF37]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono-num w-6 text-center text-xs font-bold text-[#171717] dark:text-[#F5F0E6]">
                {cartQuantity}
              </span>
              <button
                type="button"
                aria-label={`Increase ${product.name} quantity`}
                disabled={cartQuantity >= product.maxOrderQty || cartQuantity >= product.stockQty}
                onClick={() => onUpdateCartQty(product.id, cartQuantity + 1)}
                className="rounded-md p-1.5 text-[#171717] hover:bg-[#D4AF37] hover:text-[#171717] disabled:opacity-40 dark:text-[#D4AF37]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAddToCart(product)}
              className="flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{outOfStock ? 'Unavailable' : 'Add'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
