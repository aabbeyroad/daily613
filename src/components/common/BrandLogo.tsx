export default function BrandLogo({ className = '' }: { className?: string }) {
  return <img src="/logo.svg" alt="데일리613" width={704} height={513} className={`w-auto ${className}`} />;
}
