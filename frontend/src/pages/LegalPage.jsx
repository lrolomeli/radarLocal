import { AuthShell } from "../components/ui.jsx";
import { usePageMeta } from "../hooks/usePageMeta.js";
import terms from "../content/legal/terms.js";
import driverTerms from "../content/legal/driverTerms.js";
import businessTerms from "../content/legal/businessTerms.js";
import privacy from "../content/legal/privacy.js";

const DOCUMENTS = {
  terms,
  driverTerms,
  businessTerms,
  privacy,
};

const LegalPage = ({ document }) => {
  const doc = DOCUMENTS[document] || terms;
  usePageMeta({ title: doc.title, description: doc.subtitle || doc.intro });

  return (
    <AuthShell title={doc.title} subtitle={doc.subtitle} showBack>
      <p className="text-ate-xs text-ate-text-hint mb-4">
        Última actualización: {doc.lastUpdated} · Versión {doc.version}
      </p>
      <p className="text-ate-sm text-ate-text-secondary mb-6">{doc.intro}</p>
      <div className="space-y-6">
        {doc.sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-ate-base font-bold text-ate-text-primary mb-2">{section.title}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="text-ate-sm text-ate-text-secondary mb-2">
                {paragraph}
              </p>
            ))}
            {section.list && (
              <ul className="list-disc pl-5 space-y-1">
                {section.list.map((item) => (
                  <li key={item} className="text-ate-sm text-ate-text-secondary">
                    {item}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </AuthShell>
  );
};

export default LegalPage;
