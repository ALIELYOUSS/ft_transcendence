
"use client";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";

import "leaflet/dist/leaflet.css";

const position: [number, number] = [32.8819, -6.9063];


const profileIcon = L.divIcon({
  className: "custom-profile-marker",
  html: `
    <div class="profile-pin">
      <img
        src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTH37MxCuOqN0ROHlzaycbQacKpH9ObC49BmO2290bH7A&s=10"
        alt="User profile"
      />
    </div>
  `,
  iconSize: [56, 66],
  iconAnchor: [28, 66],
  
  popupAnchor: [0, -66],
});


function ZoomOnMarkerClick() {
  const map = useMap();
  const City = "1337 Khouribga, Morocco"
  return (
    <Marker
      position={position}
       icon={profileIcon}
      eventHandlers={{
        click: () => {
          map.flyTo(position, 17, {
            duration: 1.5,
          });
        },
      }}
    >
      <Popup>
        {City}
      </Popup>
    </Marker>
  );
}

export default function LeafletMap() {
  return (
    <MapContainer
      className="rounded-xl "
      center={position}
      zoom={12}
      style={{ height: "850px", width: "100%" }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />

      <ZoomOnMarkerClick />
    </MapContainer>
  );
}
