import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { CreateBookingSchema, type CreateBookingInput } from "../api/schemas";
import { useCreateBooking } from "../hooks/use-dispatch";
import { ErrorBanner } from "./ErrorBanner";

const SAMPLE_HOSPITALS = [
  "Apollo Jubilee Hills",
  "KIMS Secunderabad",
  "Yashoda Somajiguda",
  "Care Banjara Hills",
  "Continental Gachibowli",
] as const;

const SAMPLE_LOCATIONS = [
  { label: "HITEC City", lat: 17.4435, lng: 78.3772 },
  { label: "Secunderabad", lat: 17.4399, lng: 78.4983 },
  { label: "Banjara Hills", lat: 17.4126, lng: 78.4482 },
] as const;

export function CreateBookingForm() {
  const createMutation = useCreateBooking();
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(CreateBookingSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      patientName: "",
      phone: "",
      hospital: SAMPLE_HOSPITALS[0],
      pickupLat: 17.4435,
      pickupLng: 78.3772,
      priority: "urgent" as const,
    },
  });

  const onSubmit = async (data: CreateBookingInput) => {
    try {
      await createMutation.mutateAsync(data);
      reset({
        patientName: "",
        phone: "",
        hospital: data.hospital,
        pickupLat: data.pickupLat,
        pickupLng: data.pickupLng,
        priority: "urgent",
      });
    } catch {
      // Error is captured by createMutation.error and rendered in ErrorBanner.
    }
  };

  const applySampleLocation = () => {
    const sample =
      SAMPLE_LOCATIONS[Math.floor(Math.random() * SAMPLE_LOCATIONS.length)] ??
      SAMPLE_LOCATIONS[0];
    setValue("pickupLat", sample.lat, { shouldValidate: true });
    setValue("pickupLng", sample.lng, { shouldValidate: true });
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit(onSubmit)}
      className="shrink-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">New Booking</h2>
        <button
          type="button"
          onClick={applySampleLocation}
          className="text-xs font-medium text-indigo-600 hover:underline"
        >
          Use sample location
        </button>
      </div>

      {createMutation.isError && (
        <div className="mb-3">
          <ErrorBanner
            message={
              createMutation.error instanceof Error
                ? createMutation.error.message
                : "Failed to create booking"
            }
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label
            htmlFor="patientName"
            className="block text-xs font-medium text-slate-700"
          >
            Patient Name
          </label>
          <input
            id="patientName"
            type="text"
            aria-invalid={Boolean(errors.patientName)}
            {...register("patientName")}
            placeholder="Aarav Sharma"
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm aria-[invalid=true]:border-red-500"
          />
          {errors.patientName && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {errors.patientName.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="phone"
            className="block text-xs font-medium text-slate-700"
          >
            Phone
          </label>
          <input
            id="phone"
            type="text"
            aria-invalid={Boolean(errors.phone)}
            {...register("phone")}
            placeholder="+919876543210"
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm aria-[invalid=true]:border-red-500"
          />
          {errors.phone && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {errors.phone.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="hospital"
            className="block text-xs font-medium text-slate-700"
          >
            Hospital
          </label>
          <select
            id="hospital"
            {...register("hospital")}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            {SAMPLE_HOSPITALS.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="priority"
            className="block text-xs font-medium text-slate-700"
          >
            Priority
          </label>
          <select
            id="priority"
            {...register("priority")}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            <option value="critical">Critical</option>
            <option value="urgent">Urgent</option>
            <option value="normal">Normal</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="pickupLat"
            className="block text-xs font-medium text-slate-700"
          >
            Pickup Lat
          </label>
          <input
            id="pickupLat"
            type="number"
            step="any"
            aria-invalid={Boolean(errors.pickupLat)}
            {...register("pickupLat")}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm aria-[invalid=true]:border-red-500"
          />
          {errors.pickupLat && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {errors.pickupLat.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="pickupLng"
            className="block text-xs font-medium text-slate-700"
          >
            Pickup Lng
          </label>
          <input
            id="pickupLng"
            type="number"
            step="any"
            aria-invalid={Boolean(errors.pickupLng)}
            {...register("pickupLng")}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm aria-[invalid=true]:border-red-500"
          />
          {errors.pickupLng && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {errors.pickupLng.message}
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {createMutation.isPending ? "Creating..." : "Create Booking"}
        </button>
      </div>
    </form>
  );
}
