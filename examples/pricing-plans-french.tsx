import { PricingPlans } from "@/components/anyglass/pricing-plans";

export default function PricingPlansFrench() {
  return (
    <div lang="fr" className="w-full max-w-[860px]">
      <PricingPlans
        as="h3"
        title="Trois façons d’apprendre"
        description="Le premier cours est offert, quelle que soit la formule."
        recommended="atelier"
        defaultBilling="yearly"
        currency="EUR"
        locale="fr-FR"
        labels={{
          billing: "Paiement",
          monthly: "Au mois",
          yearly: "À l’année",
          recommended: "Conseillé",
          choose: "Choisir {plan}",
          perMonth: "par mois",
          overYear: "{total} sur un an",
          perMonthYearly: "par mois, payé à l’année",
          yearSaving: "{total} par an, soit {saving} de moins",
          year: "{total} par an",
          saves: "L’année coûte {percent} de moins",
          savesUpTo: "L’année coûte jusqu’à {percent} de moins",
        }}
        plans={[
          {
            id: "libre",
            name: "Libre",
            description: "Les cours enregistrés, à votre rythme.",
            price: { monthly: 9, yearly: 90 },
            features: ["Tous les cours enregistrés", "Les fiches à imprimer"],
          },
          {
            id: "atelier",
            name: "Atelier",
            description: "Un professeur, en petit groupe.",
            price: { monthly: 32, yearly: 312 },
            features: ["Un cours en direct par semaine", "8 élèves au plus", "Vos exercices corrigés"],
          },
          {
            id: "ecole",
            name: "École",
            description: "Pour une classe entière.",
            price: "Sur devis",
            note: "selon le nombre d’élèves",
            features: ["Un accès par élève", "Le suivi de la classe"],
            cta: "Nous écrire",
          },
        ]}
      />
    </div>
  );
}
