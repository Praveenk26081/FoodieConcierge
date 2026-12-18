import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { FoodScanResult, Product } from '../types';
import { ProductCard } from './ProductCard';

interface FoodScanViewProps {
  lang: 'en' | 'ta';
  wishlistIds: number[];
  compareList: Product[];
  onToggleWishlist: (productId: number) => void;
  onToggleCompare: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onViewProduct: (product: Product) => void;
  onToast: (msg: string) => void;
}

const SAMPLE_DISH_URL = '/src/assets/images/product_fitfuel_protein_bowl_1797527657963.jpg';

export const FoodScanView: React.FC<FoodScanViewProps> = ({
  lang,
  wishlistIds,
  compareList,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onViewProduct,
  onToast,
}) => {
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [notes, setNotes] = useState('');
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<FoodScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not supported in this browser. Please upload a food photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setError('Camera permission denied or unavailable. Use the Upload Photo option below.');
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 720;
    canvas.height = video.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPreviewDataUrl(dataUrl);
    setMimeType('image/jpeg');
    setResult(null);
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP food photo.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Photo size must be 4 MB or smaller.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        setMimeType(file.type);
        setResult(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSampleDish = async () => {
    setError(null);
    try {
      const resp = await fetch(SAMPLE_DISH_URL);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPreviewDataUrl(reader.result);
          setMimeType(blob.type || 'image/jpeg');
          setResult(null);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setError('Unable to load sample dish photo. Please upload an image from your device.');
    }
  };

  const handleAnalyze = async () => {
    if (!previewDataUrl) {
      setError('Capture or upload a food photo first.');
      return;
    }
    setScanning(true);
    setError(null);
    try {
      const res = await apiFetch<FoodScanResult>('/api/ai/scan-food', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: previewDataUrl,
          mimeType,
          notes: notes.trim() || undefined,
        }),
      });
      setResult(res);
      onToast('Food photo analyzed successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze food photo.';
      setError(msg);
    } finally {
      setScanning(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-[#DED4C1] bg-white p-6 text-[#171717] sm:p-8 dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8B6B15] dark:text-[#D4AF37]">
              AI Food Vision &amp; Discovery
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
              Scan &amp; Discover Food
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#171717]/75 dark:text-[#F5F0E6]/75">
              Snap a meal or upload a dish photo to inspect likely dishes, visible ingredients,
              approximate macros, possible allergens, healthier swaps, and matching local kitchens
              ready to order.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!cameraActive ? (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#171717] hover:bg-[#e1be4c]"
              >
                <Camera className="h-4 w-4" />
                <span>Open Camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
              >
                <X className="h-4 w-4" />
                <span>Stop Camera</span>
              </button>
            )}
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/60 px-4 py-2.5 text-xs font-semibold text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]">
              <ImagePlus className="h-4 w-4 text-[#D4AF37]" />
              <span>Upload Dish Photo</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => void handleLoadSampleDish()}
              className="rounded-xl border border-[#DED4C1] bg-white px-3.5 py-2.5 text-xs font-medium text-[#171717] hover:border-[#D4AF37] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]"
            >
              Use Sample Bowl Photo
            </button>
          </div>
        </div>

        {/* Mandatory Estimation & Allergy Disclaimer */}
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 text-xs text-[#171717] dark:text-[#F5F0E6]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
          <p>
            <strong>Visual Estimation Notice:</strong> Calorie counts, macronutrients, and possible
            allergens from photos are approximate visual estimates and never replace certified
            nutrition labels or medical allergy advice.
          </p>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Camera / Preview Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {cameraActive ? (
              <div className="overflow-hidden rounded-2xl border border-[#DED4C1] bg-black dark:border-[#2E2E2E]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="aspect-[4/3] w-full object-cover"
                />
                <div className="flex justify-center bg-[#171717] p-3">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold text-[#171717]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture Dish Snapshot</span>
                  </button>
                </div>
              </div>
            ) : previewDataUrl ? (
              <div className="overflow-hidden rounded-2xl border border-[#DED4C1] bg-[#F5F0E6] dark:border-[#2E2E2E] dark:bg-[#171717]">
                <img
                  src={previewDataUrl}
                  alt="Selected food photo for AI analysis"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#DED4C1] bg-[#F5F0E6]/60 p-6 text-center dark:border-[#2E2E2E] dark:bg-[#171717]">
                <Utensils className="h-10 w-10 text-[#D4AF37]" />
                <p className="mt-3 text-sm font-semibold text-[#171717] dark:text-[#F5F0E6]">
                  No meal photo selected yet
                </p>
                <p className="mt-1 text-xs text-[#171717]/65 dark:text-[#F5F0E6]/65">
                  Open your camera, upload JPG/PNG/WebP (&le;4 MB), or try the sample bowl photo.
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-[#171717]/80 dark:text-[#F5F0E6]/80">
                Optional Context (portion size, dietary focus, cravings)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., High-protein post-workout lunch or dairy-free check"
                className="mt-1 w-full rounded-xl border border-[#DED4C1] bg-[#F5F0E6]/50 px-3 py-2 text-sm focus:border-[#D4AF37] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#171717]"
              />
            </div>

            <button
              type="button"
              disabled={!previewDataUrl || scanning}
              onClick={() => void handleAnalyze()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#171717] transition-colors hover:bg-[#e1be4c] disabled:opacity-50"
            >
              {scanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing Food Photo...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Dish with AI</span>
                </>
              )}
            </button>
          </div>

          {/* Scan Output Column */}
          <div className="lg:col-span-7">
            {!result ? (
              <div className="flex h-full flex-col justify-center rounded-2xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-6 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <h2 className="font-display text-xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                  What FoodieBot Vision Inspects
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm text-[#171717]/80 dark:text-[#F5F0E6]/80">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <span>Identifies likely dishes &amp; traditional regional preparations</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <span>Lists visible ingredients &amp; potential hidden allergens</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <span>Estimates calories, protein, carbs, and healthy swaps</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                    <span>Matches fresh dishes from verified FoodieBot kitchens with 1-click Add to Cart</span>
                  </li>
                </ul>
              </div>
            ) : (
              <div className="space-y-4 rounded-2xl border border-[#DED4C1] bg-[#F5F0E6]/60 p-6 dark:border-[#2E2E2E] dark:bg-[#171717]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#8B6B15] dark:text-[#D4AF37]">
                      Likely Dish Identification
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
                      {result.likelyDishes.join(' / ')}
                    </h2>
                  </div>
                </div>

                {/* Estimated Nutrition Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-3 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-[11px] font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">
                      Est. Calories
                    </p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                      ~{result.estimatedNutrition.calories} kcal
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-3 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-[11px] font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">
                      Est. Protein
                    </p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                      ~{result.estimatedNutrition.proteinGrams} g
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-3 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-[11px] font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">
                      Est. Carbs
                    </p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                      ~{result.estimatedNutrition.carbsGrams} g
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-3 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-[11px] font-medium text-[#171717]/65 dark:text-[#F5F0E6]/65">
                      Est. Fat
                    </p>
                    <p className="font-mono-num mt-0.5 text-lg font-bold text-[#171717] dark:text-[#F5F0E6]">
                      ~{result.estimatedNutrition.fatGrams} g
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-xs font-bold text-[#171717] dark:text-[#F5F0E6]">
                      Visible Ingredients
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
                      {result.visibleIngredients.join(', ')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-xs font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                      Possible Allergens
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#171717]/80 dark:text-[#F5F0E6]/80">
                      {result.possibleAllergens.length > 0
                        ? result.possibleAllergens.join(', ')
                        : 'No major visible allergens detected (always verify with seller).'}
                    </p>
                  </div>
                </div>

                {result.healthierAlternatives.length > 0 && (
                  <div className="rounded-xl border border-[#DED4C1] bg-white p-4 dark:border-[#2E2E2E] dark:bg-[#202020]">
                    <p className="text-xs font-bold text-[#8B6B15] dark:text-[#D4AF37]">
                      Healthier Swaps &amp; Balance Tips
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#171717]/80 dark:text-[#F5F0E6]/80">
                      {result.healthierAlternatives.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <p className="text-xs italic text-[#171717]/70 dark:text-[#F5F0E6]/70">
                  {result.confidenceNote}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Matching Fresh Kitchen Dishes */}
      {result && result.matchedProducts.length > 0 && (
        <div>
          <h2 className="font-display mb-4 text-2xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            Order Similar Fresh Dishes Nearby
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.matchedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                lang={lang}
                isWishlisted={wishlistIds.includes(product.id)}
                isCompared={compareList.some((c) => c.id === product.id)}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onAddToCart={onAddToCart}
                onViewDetails={onViewProduct}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
