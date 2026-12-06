import { FormEvent, useState } from "react";
import { apiFetch, responseError } from "../lib/api";

type Employee = {
  employee_code: string;
  employee_name: string;
  designation: string;
  grade: string;
  country: string;
  location: string;
  L1_business_unit: string;
  department: string;
  skill_details: string;
  project_details: string;
  employment_status: string;
  score: number;
};

export default function EmployeeDirectory() {
  const [query, setQuery] = useState("");
  const [topK, setTopK] = useState("10");
  const [results, setResults] = useState<Employee[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [agentQuery, setAgentQuery] = useState("");
  const [agentAnswer, setAgentAnswer] = useState("");
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [linking, setLinking] = useState(false);
  const [linkNotice, setLinkNotice] = useState("");
  const [linkError, setLinkError] = useState("");

  async function searchEmployees(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const searchText = query.trim();
    if (!searchText || loading) return;

    setLoading(true);
    setError("");
    setHasSearched(true);
    try {
      const response = await apiFetch("/admin/employees/search", {
        method: "POST",
        body: JSON.stringify({ query: searchText, top_k: Number(topK) }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json() as { results: Employee[] };
      setResults(payload.results);
    } catch (caught) {
      setResults([]);
      setError(caught instanceof Error ? caught.message : "Employee search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function askEmployeeAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = agentQuery.trim();
    if (!query || agentLoading) return;

    setAgentLoading(true);
    setAgentError("");
    setAgentAnswer("");
    try {
      const response = await apiFetch("/admin/employees/agent", {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json() as { answer: string };
      setAgentAnswer(payload.answer);
    } catch (caught) {
      setAgentError(caught instanceof Error ? caught.message : "Employee lookup failed.");
    } finally {
      setAgentLoading(false);
    }
  }

  async function linkEmployeeAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const userEmail = accountEmail.trim();
    const code = employeeCode.trim();
    if (!userEmail || !code || linking) return;

    setLinking(true);
    setLinkNotice("");
    setLinkError("");
    try {
      const response = await apiFetch("/admin/employees/link", {
        method: "POST",
        body: JSON.stringify({ user_email: userEmail, employee_code: code }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json() as { user_email: string; employee_code: string };
      setLinkNotice(`Linked ${payload.user_email} to ${payload.employee_code}.`);
      setEmployeeCode("");
    } catch (caught) {
      setLinkError(caught instanceof Error ? caught.message : "Unable to link account.");
    } finally {
      setLinking(false);
    }
  }

  return (
    <div className="min-h-full bg-white px-5 py-7 text-black lg:px-8">
      <header className="mb-6 border-b border-figma-hairline pb-5">
        <p className="mb-1 font-mono text-xs uppercase text-black/60">People data</p>
        <h1 className="text-2xl font-semibold">Employee Directory</h1>
      </header>

      <section className="mb-7 border-b border-figma-hairline pb-6" aria-labelledby="employee-agent-heading">
        <h2 id="employee-agent-heading" className="mb-3 text-base font-semibold">Ask the employee agent</h2>
        <form onSubmit={askEmployeeAgent} className="flex flex-col gap-3 sm:flex-row">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Employee profile request</span>
            <input
              value={agentQuery}
              onChange={(event) => setAgentQuery(event.target.value)}
              placeholder="Show all details for ASQ00009"
              maxLength={500}
              className="min-h-11 w-full rounded-md border border-figma-hairline bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-black focus:ring-2 focus:ring-black/15"
            />
          </label>
          <button
            type="submit"
            disabled={!agentQuery.trim() || agentLoading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-black px-5 text-sm font-medium text-white transition-colors hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {agentLoading ? "Looking up..." : "Ask agent"}
          </button>
        </form>
        {agentError && <div role="alert" className="mt-3 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-900">{agentError}</div>}
        {agentAnswer && <pre role="status" className="mt-4 whitespace-pre-wrap break-words border-l-2 border-figma-hairline bg-figma-soft/50 px-4 py-3 font-sans text-sm leading-6 text-black">{agentAnswer}</pre>}
      </section>

      <section className="mb-7 border-b border-figma-hairline pb-6" aria-labelledby="employee-link-heading">
        <h2 id="employee-link-heading" className="mb-3 text-base font-semibold">Link employee account</h2>
        <form onSubmit={linkEmployeeAccount} className="flex flex-col gap-3 sm:flex-row">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Customer account email</span>
            <input
              type="email"
              required
              value={accountEmail}
              onChange={(event) => setAccountEmail(event.target.value)}
              placeholder="Account email"
              maxLength={254}
              className="min-h-11 w-full rounded-md border border-figma-hairline bg-white px-3 py-2.5 text-sm text-black outline-none focus:border-black focus:ring-2 focus:ring-black/15"
            />
          </label>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Employee code to link</span>
            <input
              value={employeeCode}
              onChange={(event) => setEmployeeCode(event.target.value)}
              placeholder="Employee code"
              maxLength={32}
              className="min-h-11 w-full rounded-md border border-figma-hairline bg-white px-3 py-2.5 font-mono text-sm text-black outline-none focus:border-black focus:ring-2 focus:ring-black/15"
            />
          </label>
          <button
            type="submit"
            disabled={!accountEmail.trim() || !employeeCode.trim() || linking}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-black bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-figma-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {linking ? "Linking..." : "Link account"}
          </button>
        </form>
        {linkError && <div role="alert" className="mt-3 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-900">{linkError}</div>}
        {linkNotice && <div role="status" className="mt-3 border-l-2 border-emerald-700 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{linkNotice}</div>}
      </section>

      <form onSubmit={searchEmployees} className="mb-5 flex flex-col gap-3 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search employees</span>
          <svg className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-black/60" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m21 21-4.3-4.3M10.8 18a7.2 7.2 0 1 1 0-14.4 7.2 7.2 0 0 1 0 14.4Z" />
          </svg>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search employees"
            maxLength={500}
            className="min-h-11 w-full rounded-md border border-figma-hairline bg-white py-2.5 pl-10 pr-3 text-sm text-black outline-none focus:border-black focus:ring-2 focus:ring-black/15"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-black/70">
          <span>Results</span>
          <select
            value={topK}
            onChange={(event) => setTopK(event.target.value)}
            className="min-h-11 rounded-md border border-figma-hairline bg-white px-3 text-sm text-black outline-none focus:border-black"
          >
            {[5, 10, 20, 25].map((count) => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <button
          type="submit"
          disabled={!query.trim() || loading}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-black px-5 text-sm font-medium text-white transition-colors hover:bg-black/80 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && <div role="alert" className="mb-4 border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</div>}

      <section aria-live="polite" className="border-t border-figma-hairline">
        <div className="flex min-h-11 items-center justify-between border-b border-figma-hairline text-sm">
          <h2 className="font-medium">Matches</h2>
          <span className="font-mono text-xs text-black/60">{hasSearched ? `${results.length} found` : "Ready"}</span>
        </div>

        {results.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr className="border-b border-figma-hairline text-xs uppercase text-black/60">
                  <th className="px-3 py-3 font-mono font-medium">Employee</th>
                  <th className="px-3 py-3 font-mono font-medium">Role</th>
                  <th className="px-3 py-3 font-mono font-medium">Department</th>
                  <th className="px-3 py-3 font-mono font-medium">Location</th>
                  <th className="px-3 py-3 font-mono font-medium">Skills</th>
                  <th className="px-3 py-3 font-mono font-medium">Projects</th>
                  <th className="px-3 py-3 text-right font-mono font-medium">Match</th>
                </tr>
              </thead>
              <tbody>
                {results.map((employee) => (
                  <tr key={employee.employee_code} className="border-b border-figma-hairline-soft align-top hover:bg-figma-soft/60">
                    <td className="px-3 py-3">
                      <div className="font-medium">{employee.employee_name}</div>
                      <div className="font-mono text-xs text-black/60">{employee.employee_code}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div>{employee.designation}</div>
                      <div className="text-xs text-black/60">{employee.grade}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div>{employee.department}</div>
                      <div className="text-xs text-black/60">{employee.L1_business_unit}</div>
                    </td>
                    <td className="px-3 py-3">{employee.location}, {employee.country}</td>
                    <td className="max-w-64 px-3 py-3 text-black/75">{employee.skill_details || "-"}</td>
                    <td className="max-w-64 px-3 py-3 text-black/75">{employee.project_details || "-"}</td>
                    <td className="px-3 py-3 text-right font-mono">{employee.score.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-sm text-black/60">
            {loading ? "Searching employee profiles..." : hasSearched && !error ? "No matching employees" : "No results"}
          </div>
        )}
      </section>
    </div>
  );
}