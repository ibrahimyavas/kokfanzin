import Logo from "@/components/Logo";
import OrhunSequence from "@/components/OrhunSequence";

export default function Loading() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-ivory">
      <Logo className="w-32 text-kok" />
      <OrhunSequence interval={1400} className="mt-8 px-4 text-jet" />
    </div>
  );
}
