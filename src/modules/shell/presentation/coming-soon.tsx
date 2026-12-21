export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-[#2C3F5E]">{title}</h1>
      <p className="text-muted-foreground">
        This module ships in a later Nexara WACRM milestone. The tenant-scoped D1 tables are already in place.
      </p>
    </div>
  );
}
