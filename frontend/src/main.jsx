import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AuthProvider } from "./contexts/AuthContext";
import { EventProvider } from "./contexts/EventContext";
import { BookingProvider } from "./contexts/BookingContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <EventProvider>
        <BookingProvider>
          <App />
        </BookingProvider>
      </EventProvider>
    </AuthProvider>
  </React.StrictMode>
);
