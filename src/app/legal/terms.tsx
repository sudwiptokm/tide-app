import { LegalDoc } from '@/components/ui/LegalDoc';
import { TERMS_OF_SERVICE } from '@/content/legal';

export default function Terms() {
  return <LegalDoc doc={TERMS_OF_SERVICE} />;
}
