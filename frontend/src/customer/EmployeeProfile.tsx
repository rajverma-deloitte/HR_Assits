import { useEffect, useState } from "react";
import { apiFetch, responseError } from "../lib/api";

type Employee = Record<string, string | number | boolean | null>;

const fields: [string, string][] = [
  ["Employee code", "employee_code"],
  ["Name", "employee_name"],
  ["Designation", "designation"],
  ["Grade", "grade"],
  ["Employment type", "employment_type"],
  ["Employment status", "employment_status"],
  ["Department", "department"],
  ["Functional area", "functional_area"],
  ["Business unit", "L1_business_unit"],
  ["Service line", "L2_service_line"],
  ["Sub-service line", "L3_sub_service_line"],
  ["Functional group", "L4_functional_area"],
  ["Location", "location"],
  ["Country", "country"],
  ["Primary skill", "primary_skill"],
  ["Skills", "skill_details"],
  ["Experience", "total_experience_years"],
  ["Projects", "project_details"],
];

export default function EmployeeProfile() {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void apiFetch("/employee/me")
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        const payload = await response.json() as { employee: Employee };
        if (active) setEmployee(payload.employee);
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load your employee profile.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <main className="min-h-full bg-white px-5 py-8 text-black lg:px-8">
      <header className="mb-6 border-b border-figma-hairline pb-5">
        <p className="mb-1 font-mono text-xs uppercase text-black/60">Employee record</p>
        <h1 className="text-2xl font-semibold">My details</h1>
      </header>
      {loading && <p className="py-8 text-sm text-black/60">Loading your profile...</p>}
      {error && <div role="alert" className="border-l-2 border-red-600 bg-red-50 px-4 py-3 text-sm text-red-900">{error}</div>}
      {employee && (
        <dl className="grid grid-cols-1 divide-y divide-figma-hairline border-y border-figma-hairline sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {fields.map(([label, key]) => {
            const value = employee[key];
            if (value === null || value === undefined || value === "") return null;
            return (
              <div key={key} className="border-b border-figma-hairline px-3 py-4 sm:odd:border-r">
                <dt className="font-mono text-xs uppercase text-black/55">{label}</dt>
                <dd className="mt-1 break-words text-sm text-black">
                  {key === "total_experience_years" ? `${value} years` : String(value)}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </main>
  );
}