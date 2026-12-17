export function AdminHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight lg:text-4xl">{title}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function AdminEmpty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-12 text-center text-sm text-zinc-600">{children}</p>;
}
