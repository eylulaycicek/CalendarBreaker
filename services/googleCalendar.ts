/* eslint-disable @typescript-eslint/no-explicit-any */
// Simple wrapper for Google Calendar API logic

// Scope required to read events
const SCOPES = 'https://www.googleapis.com/auth/calendar.events.readonly';
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';

declare global {
  interface Window {
    gapi: any;
    google: any;
  }
}

export interface CalendarAuth {
  isAuthenticated: boolean;
  userEmail: string | null;
  events: string[];
}

let tokenClient: any;
let gapiInited = false;
let gisInited = false;

export const initializeGoogleApi = (clientId: string, callback: () => void) => {
  if (!window.gapi || !window.google) {
    console.warn("Google Scripts not loaded yet");
    return;
  }

  // 1. Load GAPI Client
  window.gapi.load('client', async () => {
    await window.gapi.client.init({
      discoveryDocs: [DISCOVERY_DOC],
    });
    gapiInited = true;
    checkInit(callback);
  });

  // 2. Load GIS Client
  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    callback: '', // defined at request time
  });
  gisInited = true;
  checkInit(callback);
};

const checkInit = (callback: () => void) => {
  if (gapiInited && gisInited) {
    callback();
  }
};

export const loginAndFetchEvents = async (): Promise<string[]> => {
  return new Promise((resolve, reject) => {
    if (!tokenClient) return reject("API not initialized");

    tokenClient.callback = async (resp: any) => {
      if (resp.error) {
        reject(resp);
      }
      await listUpcomingEvents(resolve);
    };

    if (window.gapi.client.getToken() === null) {
      // Prompt the user to select a Google Account and ask for consent to share their data
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } else {
      // Skip display of account chooser and consent dialog for an existing session
      tokenClient.requestAccessToken({ prompt: '' });
    }
  });
};

const listUpcomingEvents = async (resolve: (events: string[]) => void) => {
  try {
    const request = {
      'calendarId': 'primary',
      'timeMin': (new Date()).toISOString(),
      'showDeleted': false,
      'singleEvents': true,
      'maxResults': 50,
      'orderBy': 'startTime',
    };
    
    const response = await window.gapi.client.calendar.events.list(request);
    const events = response.result.items;
    
    if (!events || events.length === 0) {
      resolve([]);
      return;
    }

    // Extract titles
    const titles = events
      .map((event: any) => event.summary)
      .filter((title: string | undefined) => title && title.trim() !== "");
      
    resolve(titles);
  } catch (err) {
    console.error("Error fetching events", err);
    resolve([]);
  }
};
