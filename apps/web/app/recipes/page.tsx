import { SiteFooter } from "@/components/SiteFooter";
import { listRecipes } from "@/lib/chain";
import { Hash, Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const recipes = await listRecipes().catch(() => []);
  return (
    <>
    <main className="page space-y-6" data-bar="green">
      <div className="space-y-2">
        <h1 className="title">Recipe track records</h1>
        <p className="max-w-2xl text-muted">
          A recipe is one exact way of running MiroFish: image, model, rounds, interview prompt. Every scored forecast adds
          to its public Brier record. Hiding runs counts as the worst possible score.
        </p>
      </div>
      <div className="overflow-x-auto bg-panel">
        <table className="w-full text-sm">
          <thead className="text-left text-sm text-muted">
            <tr className="border-b border-line">
              <th className="px-4 py-2">Recipe</th>
              <th className="px-4 py-2">Forecasts</th>
              <th className="px-4 py-2">Scored</th>
              <th className="px-4 py-2">Mean Brier (lower is better)</th>
              <th className="px-4 py-2">Hidden-run penalties</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {recipes.map((r) => (
              <tr key={r.address} className="border-b border-line last:border-0">
                <td className="px-4 py-2">
                  <Hash value={r.recipeHash} len={10} />
                </td>
                <td className="px-4 py-2">{r.forecasts}</td>
                <td className="px-4 py-2">{r.scored}</td>
                <td className="px-4 py-2">{r.meanBrierBps === null ? "—" : (r.meanBrierBps / 10000).toFixed(3)}</td>
                <td className="px-4 py-2">{r.incomplete}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {recipes.length === 0 && <Panel className="text-sm text-muted">No recipes registered yet.</Panel>}
    </main>
    <SiteFooter />
    </>
  );
}
