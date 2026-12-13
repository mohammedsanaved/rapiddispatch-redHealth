import { useAmbulances } from "../hooks/use-dispatch";

export function AmbulancePanel() {
  const { data, isLoading, isError } = useAmbulances();

  return (
    <aside className="flex h-full min-h-0 flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 shrink-0 text-sm font-bold text-slate-900">
        Fleet Status
      </h2>

      <div className="flex-1 min-h-0 overflow-y-auto pr-1 thin-scrollbar">
        {isLoading && <p className="text-xs text-slate-500">Loading fleet...</p>}
        {isError && (
          <p className="text-xs text-red-600">Failed to load ambulances</p>
        )}

        {data && data.length === 0 && (
          <p className="text-xs text-slate-500">No ambulances registered.</p>
        )}

        {data && data.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {data.map((amb) => (
              <li
                key={amb.id}
                className="flex items-center justify-between py-2 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-slate-800">
                    {amb.vehicleNumber}
                  </span>
                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {amb.type}
                  </span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    amb.status === "available"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {amb.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
