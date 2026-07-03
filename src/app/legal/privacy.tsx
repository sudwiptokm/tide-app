import { LegalDoc } from '@/components/ui/LegalDoc';
import { PRIVACY_POLICY } from '@/content/legal';

export default function Privacy() {
  return <LegalDoc doc={PRIVACY_POLICY} />;
}
