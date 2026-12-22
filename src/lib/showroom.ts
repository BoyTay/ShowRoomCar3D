/** How to reach the showroom, shown in the footer. The words around it (street, days) are in messages/. */
export const SHOWROOM = {
  phone: "0947636963",
  phoneShown: "0947 636 963",
  email: "pth.trunghieu@gmail.com",
  /** Opens the visitor's own maps app with the route. */
  directionsUrl: `https://www.google.com/maps/dir/?${new URLSearchParams({
    api: "1",
    destination: "5 Khe Sanh, Phường Xuân Hương, Đà Lạt, Lâm Đồng",
  })}`,
} as const;

/** The footer, where the contact details are. */
export const CONTACT_ID = "contact";
