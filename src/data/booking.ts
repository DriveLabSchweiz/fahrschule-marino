import { services } from './site';

// Form values are part of the existing /api/contact contract.
export function bookingUrl(source: string) {
  const slug = source.replaceAll('/', '');
  const service = services.find(item => item.slug === slug || item.name === source);
  const name = service?.slug ?? (slug.startsWith('fahrschule-') ? 'fahrstunden' : '');
  const value = name === 'verkehrskundeunterricht' ? 'vku'
    : name === 'fahrpruefung' ? 'pruefungsvorbereitung' : name;
  return value ? '/kontakt/?kurs=' + value + '#anfrage' : '/kontakt/#anfrage';
}
