import { AmbulancePanel } from "./components/AmbulancePanel";
import { Board } from "./components/Board";
import { CreateBookingForm } from "./components/CreateBookingForm";

export function App() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      <header className="shrink-0 border-b border-slate-200 bg-white px-6 py-3">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              RapidDispatch
            </h1>
            <p className="text-xs text-slate-500">
              Emergency Ambulance Dispatch Board
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
            Live polling (3s)
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 min-h-0 flex-col gap-4 px-6 py-4">
        <CreateBookingForm />

        <div className="grid flex-1 min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)_200px] gap-4 xl:grid-cols-[minmax(0,1fr)_280px] xl:grid-rows-1">
          <Board />
          <AmbulancePanel />
        </div>
      </main>
    </div>
  );
}

export default App;
