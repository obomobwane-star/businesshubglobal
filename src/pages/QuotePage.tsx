import { ServiceOrderPage } from './ServiceOrderPage';

interface QuotePageProps {
  initialDivisionSlug?: string;
  initialSubService?: string;
  initialContractModel?: string;
  onNavigate: (path: string) => void;
}

export function QuotePage({
  initialDivisionSlug,
  initialSubService,
  initialContractModel,
  onNavigate,
}: QuotePageProps) {
  return (
    <ServiceOrderPage
      divisionSlug={initialDivisionSlug}
      initialService={initialSubService}
      initialPackage={initialContractModel}
      initialRequestType="formal_quote"
      onNavigate={onNavigate}
    />
  );
}
