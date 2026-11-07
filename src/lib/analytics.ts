export type AnalyticsEventName =
  | 'page_view'
  | 'sizing_started'
  | 'sizing_completed'
  | 'pdf_generated'
  | 'project_saved'
  | 'supplier_viewed'
  | 'supplier_whatsapp_clicked'
  | 'supplier_phone_clicked'
  | 'catalog_item_selected';

/**
 * L'application autonome ne transmet aucune télémétrie.
 * Le type et la fonction sont conservés pour permettre aux écrans métier
 * existants de rester compatibles sans introduire de dépendance réseau.
 */
export function trackEvent(_eventName: AnalyticsEventName, _eventData: Record<string, unknown> = {}): void {
  // Intentionnellement vide : aucun événement ne quitte l'appareil.
}
