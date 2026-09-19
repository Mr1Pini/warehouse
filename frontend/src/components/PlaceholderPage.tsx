export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <div>
      <h1 className="mb-2 text-xl font-semibold text-ink-900">{title}</h1>
      <p className="text-sm text-ink-500">Цей розділ буде реалізовано на наступних етапах.</p>
    </div>
  );
}
