import { ProductBacklogs } from "./product-backlogs";

export default function HomePage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Product backlogs</h1>
      <ProductBacklogs />
    </section>
  );
}
