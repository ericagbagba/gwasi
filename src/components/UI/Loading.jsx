export default function Loading({ label = 'Chargement…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-ink-500">
      <div className="w-10 h-10 border-4 border-ink-200 border-t-brand-600 rounded-full animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
