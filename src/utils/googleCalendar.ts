import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../firebase';
import { Shift } from '../types';

let cachedAccessToken: string | null = null;

export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

export const getCachedAccessToken = () => cachedAccessToken;

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

// Initiate Google Sign In with Google Calendar Scope
export async function connectGoogleCalendar(): Promise<string | null> {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope(CALENDAR_SCOPE);

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);

    if (credential?.accessToken) {
      cachedAccessToken = credential.accessToken;
      localStorage.setItem('gcal_token', cachedAccessToken);
      return cachedAccessToken;
    }
    return null;
  } catch (err) {
    console.error('Error connecting Google Calendar:', err);
    throw err;
  }
}

// Format ISO date and time for Google Calendar Event
function buildEventTimes(dateStr: string, horario: string, periodo: 'Diurno' | 'Noturno') {
  // dateStr is "YYYY-MM-DD"
  let startHour = 8;
  let durationHours = 12;

  if (periodo === 'Noturno' || horario.includes('20:') || horario.includes('19:')) {
    startHour = horario.startsWith('19:') ? 19 : 20;
  } else {
    startHour = horario.startsWith('07:') ? 7 : 8;
  }

  const startDate = new Date(`${dateStr}T${String(startHour).padStart(2, '0')}:00:00`);
  const endDate = new Date(startDate.getTime() + durationHours * 3600 * 1000);

  return {
    startIso: startDate.toISOString(),
    endIso: endDate.toISOString(),
  };
}

// Sync shift addition to Google Calendar
export async function addShiftToGoogleCalendar(dateStr: string, shift: Shift, userEmail?: string): Promise<string | null> {
  const token = cachedAccessToken || localStorage.getItem('gcal_token');
  if (!token) {
    console.warn('Google Calendar token not available. User needs to connect Google Calendar.');
    return null;
  }

  try {
    const { startIso, endIso } = buildEventTimes(dateStr, shift.horario || '08:00 as 20:00', shift.periodo || 'Diurno');
    const [y, m, d] = dateStr.split('-');
    const formattedDate = `${d}/${m}/${y}`;

    const eventPayload = {
      summary: `🚨 Escala Extra PCCE - ${shift.periodo || 'Plantão'} (${shift.horario})`,
      location: '1ª Delegacia de Polícia Civil de Maracanaú - 1DP Maracanaú, Ceará',
      description: `Escala de Serviço Extra - 1DP Maracanaú\n\nData: ${formattedDate}\nPeríodo: ${shift.periodo}\nHorário: ${shift.horario}\nMotivo: ${shift.motivo || 'Plantão OIP'}\nStatus: Agendado via Sistema de Escalas 1DP.`,
      start: {
        dateTime: startIso,
        timeZone: 'America/Fortaleza',
      },
      end: {
        dateTime: endIso,
        timeZone: 'America/Fortaleza',
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 1440 }, // 1 day before
          { method: 'popup', minutes: 120 },  // 2 hours before
        ],
      },
    };

    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventPayload),
    });

    if (response.ok) {
      const data = await response.json();
      return data.id || null;
    } else if (response.status === 401) {
      // Token expired
      localStorage.removeItem('gcal_token');
      cachedAccessToken = null;
      throw new Error('Sessão do Google Agenda expirada. Por favor, conecte novamente.');
    } else {
      const errJson = await response.json().catch(() => ({}));
      console.error('Google Calendar API Error:', errJson);
      throw new Error('Falha ao sincronizar com Google Agenda.');
    }
  } catch (err: any) {
    console.error('Error adding shift to Google Calendar:', err);
    throw err;
  }
}

// Remove shift from Google Calendar in real time
export async function removeShiftFromGoogleCalendar(eventId: string): Promise<boolean> {
  const token = cachedAccessToken || localStorage.getItem('gcal_token');
  if (!token || !eventId) return false;

  try {
    const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return response.ok || response.status === 404;
  } catch (err) {
    console.error('Error deleting event from Google Calendar:', err);
    return false;
  }
}
