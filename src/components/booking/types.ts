export interface WizardProfessional {
  id: string;
  name: string;
  title: string;
  photo_url: string | null;
}

export interface WizardTreatment {
  id: string;
  slug: string;
  name: string;
  categoryName: string;
  durationMinutes: number;
  price: number | null;
  imageUrl: string | null;
  professionals: WizardProfessional[];
}

export interface WizardSlot {
  start: string;
  time: string;
  professionalIds: string[];
}

export interface WizardBusiness {
  name: string;
  address: string;
  city: string;
  mapsUrl: string;
  whatsapp: string;
  cancellationPolicy: string;
  confirmationNote: string;
}
