import { useState } from 'react';
import { Leaf } from 'lucide-react';

// object-contain: لا يتم قص المنتج ولا تشويه أبعاده
export default function ProductImage({ src, alt, className = '', onClick }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-1 bg-cream/60 text-wine/50 ${className}`} role="img" aria-label={alt}>
        <Leaf className="h-8 w-8" /><span className="text-xs">الصورة قريبًا</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} onClick={onClick}
    className={`object-contain ${className}`} />;
}
