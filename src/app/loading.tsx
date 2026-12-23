import { LoadingScreen } from "@/components/layout/LoadingScreen";

/** Shown while a route streams in: the FEMI mark drawing itself, on a loop. */
export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <LoadingScreen loop />
    </div>
  );
}
