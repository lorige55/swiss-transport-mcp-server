/** Raw response shapes of transport.opendata.ch/v1 (only the fields we read). */

export interface RawStation {
  id: string | null;
  name: string | null;
}

export interface RawPrognosis {
  platform: string | null;
  arrival: string | null;
  departure: string | null;
  capacity1st: number | string | null;
  capacity2nd: number | string | null;
}

export interface RawCheckpoint {
  station: RawStation;
  arrival: string | null;
  departure: string | null;
  delay: number | null;
  platform: string | null;
  prognosis: RawPrognosis | null;
}

export interface RawJourney {
  name: string | null;
  category: string | null;
  number: string | number | null;
  operator: string | null;
  to: string | null;
  passList: RawCheckpoint[] | null;
  capacity1st: number | string | null;
  capacity2nd: number | string | null;
}

export interface RawWalk {
  duration: number | null;
}

export interface RawSection {
  journey: RawJourney | null;
  walk: RawWalk | null;
  departure: RawCheckpoint;
  arrival: RawCheckpoint;
}

export interface RawConnection {
  from: RawCheckpoint;
  to: RawCheckpoint;
  duration: string | null;
  transfers: number;
  products: string[];
  capacity1st: number | string | null;
  capacity2nd: number | string | null;
  sections: RawSection[];
}

export interface RawConnectionsResponse {
  connections: RawConnection[];
  from?: { name: string | null } | null;
  to?: { name: string | null } | null;
}

export interface RawStationboardEntry {
  stop: RawCheckpoint;
  name: string | null;
  category: string | null;
  number: string | number | null;
  operator: string | null;
  to: string | null;
}

export interface RawStationboardResponse {
  station: { id: string | null; name: string | null };
  stationboard: RawStationboardEntry[];
}

export interface RawLocation {
  id: string | null;
  name: string | null;
  icon?: string | null;
}

export interface RawLocationsResponse {
  stations: RawLocation[];
}
