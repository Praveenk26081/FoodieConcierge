import React, { useState } from 'react';
import { X, Star, ShieldCheck, Clock, Plus, Minus, Zap } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { Product, ReviewItem, UserAccount } from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  reviews: ReviewItem[];
  user: UserAccount | null;
  onClose: () => void;
  onAddToCart: (product: Product, qty: number) => void;
  onBuyNow: (product: Product, qty: number) => void;
  onReviewAdded: () => void;
  onRequireAuth: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  reviews,
  user,
  onClose,
  onAddToCart,
  onBuyNow,
  onReviewAdded,
  onRequireAuth,
}) => {
  const [qty, setQty] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  if (!product) return null;

  const gallery =
    product.galleryUrls && product.galleryUrls.length > 0
      ? product.galleryUrls
      : [product.imageUrl];
  const currentImg = gallery[activeImageIdx] || product.imageUrl;
  const unitPrice = product.discountPrice ?? product.price;
  const productReviews = reviews.filter(
    (r) => r.productId === product.id || r.sellerId === product.sellerId,
  );

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmittingReview(true);
    try {
      await apiFetch('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          sellerId: product.sellerId,
          rating,
          comment,
        }),
      });
      setComment('');
      onReviewAdded();
    } catch {
      // handled gracefully
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] shadow-2xl dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 rounded-lg p-1.5 hover:bg-[#F5F0E6] dark:hover:bg-[#171717]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Sticky Gallery */}
          <div className="md:col-span-6">
            <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#F5F0E6] dark:bg-[#171717]">
              <img
                src={currentImg}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            {gallery.length > 1 && (
              <div className="mt-2.5 flex gap-2">
                {gallery.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`h-14 w-16 overflow-hidden rounded-lg border-2 ${
                      idx === activeImageIdx ? 'border-[#D4AF37]' : 'border-transparent'
                    }`}
                  >
                    <img
                      src={url}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase Module */}
          <div className="flex flex-col justify-between md:col-span-6">
            <div>
              <p className="text-xs font-medium text-[#171717]/70 dark:text-[#F5F0E6]/70">
                {product.categoryName} · {product.isVeg ? 'Vegetarian' : 'Non-Vegetarian'} ·{' '}
                {product.sellerName}
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                {product.name}
              </h2>

              <div className="font-mono-num mt-2 flex items-center gap-3 text-sm">
                <span className="text-2xl font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                  ₹{unitPrice}
                </span>
                {product.discountPrice && (
                  <span className="text-sm line-through opacity-50">₹{product.price}</span>
                )}
                <span className="flex items-center gap-1 text-xs font-semibold">
                  <Star className="h-3.5 w-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                  {product.rating.toFixed(1)}
                </span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
                {product.description}
              </p>

              {/* Nutrition Grid */}
              <div className="mt-4 rounded-xl border border-[#DED4C1] bg-[#F5F0E6] p-3.5 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <div className="flex items-center justify-between text-xs font-semibold text-[#8B6B15] dark:text-[#D4AF37]">
                  <span>Nutrition Per Serving</span>
                  <span>
                    {product.nutritionVerified ? 'Lab Verified' : 'Kitchen Estimate'}
                  </span>
                </div>
                <div className="font-mono-num mt-2.5 grid grid-cols-4 gap-2 text-center">
                  <div>
                    <p className="text-base font-bold">{product.calories}</p>
                    <p className="text-[11px] opacity-70">kcal</p>
                  </div>
                  <div>
                    <p className="text-base font-bold">{product.proteinGrams}g</p>
                    <p className="text-[11px] opacity-70">Protein</p>
                  </div>
                  <div>
                    <p className="text-base font-bold">{product.carbsGrams}g</p>
                    <p className="text-[11px] opacity-70">Carbs</p>
                  </div>
                  <div>
                    <p className="text-base font-bold">{product.fatGrams}g</p>
                    <p className="text-[11px] opacity-70">Fat</p>
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-[#171717]/75 dark:text-[#F5F0E6]/75">
                <p>
                  <strong className="font-semibold">Ingredients:</strong> {product.ingredients}
                </p>
                <p>
                  <strong className="font-semibold">Allergens:</strong> {product.allergens}
                </p>
                <p className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
                    Prep {product.prepTimeMins}m · Est. Delivery {product.deliveryEstMins}m
                  </span>
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37]" />
                    Stock: {product.stockQty} · MOQ {product.minOrderQty}
                  </span>
                </p>
              </div>
            </div>

            {/* Qty & CTA */}
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#DED4C1] pt-4 dark:border-[#2E2E2E]">
              <div className="flex items-center rounded-xl border border-[#DED4C1] dark:border-[#2E2E2E]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(product.minOrderQty, q - 1))}
                  className="p-2 hover:bg-[#F5F0E6] dark:hover:bg-[#171717]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono-num px-3 text-sm font-semibold">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQty((q) => Math.min(product.maxOrderQty, product.stockQty, q + 1))
                  }
                  className="p-2 hover:bg-[#F5F0E6] dark:hover:bg-[#171717]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stockQty <= 0}
                onClick={() => {
                  onAddToCart(product, qty);
                  onClose();
                }}
                className="flex-1 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
              >
                Add to Cart · ₹{unitPrice * qty}
              </button>

              <button
                type="button"
                disabled={product.stockQty <= 0}
                onClick={() => {
                  onBuyNow(product, qty);
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#8B6B15] hover:bg-[#D4AF37]/10 disabled:opacity-50 dark:text-[#D4AF37]"
              >
                <Zap className="h-4 w-4" />
                <span>Buy Now</span>
              </button>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="mt-6 border-t border-[#DED4C1] pt-5 dark:border-[#2E2E2E]">
          <h3 className="font-display text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
            Guest Reviews ({productReviews.length})
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {productReviews.slice(0, 4).map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/40 p-3 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
              >
                <div className="flex justify-between font-semibold">
                  <span>{r.authorName}</span>
                  <span className="font-mono-num text-[#8B6B15] dark:text-[#D4AF37]">
                    {r.rating}/5
                  </span>
                </div>
                <p className="mt-1 opacity-80">{r.comment}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleSubmitReview} className="mt-4 flex flex-wrap gap-2">
            <select
              aria-label="Review rating"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-2.5 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
            >
              <option value={5}>5 Stars</option>
              <option value={4}>4 Stars</option>
              <option value={3}>3 Stars</option>
              <option value={2}>2 Stars</option>
              <option value={1}>1 Star</option>
            </select>
            <input
              type="text"
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your tasting & freshness feedback..."
              className="flex-1 min-w-[200px] rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
            >
              Post Review
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
