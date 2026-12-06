export default function EmployeeHome({ onNavigate }: { onNavigate: (page: string) => void }) {
  return (
    <main className="min-h-full bg-white px-5 py-8 text-black lg:px-8">
      <header className="border-b border-figma-hairline pb-7">
        <p className="mb-2 font-mono text-xs uppercase text-black/60">Employee services</p>
        <h1 className="text-3xl font-semibold">HR Assist</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-black/65">
          Get guidance on employee records, leave, benefits, and workplace questions.
        </p>
        <button
          onClick={() => onNavigate("chat")}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-black px-5 text-sm font-medium text-white hover:bg-black/80"
        >
          Ask HR
        </button>
      </header>

      <section className="mt-8" aria-labelledby="hr-topics-heading">
        <h2 id="hr-topics-heading" className="mb-3 text-base font-semibold">HR topics</h2>
        <div className="divide-y divide-figma-hairline border-y border-figma-hairline">
          {[
            ["Employee profile", "View your linked employee record", "profile"],
            ["Leave and benefits", "Ask about leave, benefits, and available processes", "chat"],
            ["Workplace questions", "Get guidance or find the right HR contact", "chat"],
          ].map(([title, detail, page]) => (
            <button
              key={title}
              onClick={() => onNavigate(page)}
              className="flex min-h-16 w-full items-center justify-between gap-4 py-4 text-left hover:bg-figma-soft/50"
            >
              <span>
                <span className="block text-sm font-medium">{title}</span>
                <span className="mt-1 block text-xs text-black/60">{detail}</span>
              </span>
              <span aria-hidden="true" className="text-lg text-black/50">→</span>
            </button>
          ))}
        </div>
      </section>

      <section className="mt-8" aria-labelledby="hr-requests-heading">
        <h2 id="hr-requests-heading" className="mb-3 text-base font-semibold">Your HR activity</h2>
        <button
          onClick={() => onNavigate("requests")}
          className="flex min-h-14 w-full items-center justify-between border-b border-figma-hairline py-4 text-left hover:bg-figma-soft/50"
        >
          <span className="text-sm">View your HR requests and responses</span>
          <span aria-hidden="true" className="text-lg text-black/50">→</span>
        </button>
      </section>
    </main>
  );
}