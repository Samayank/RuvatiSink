# Ruvati

This is a React, TypeScript and Vite catalogue. It runs from the domain root. For a fresh install use a current Node 22 release and run `npm ci`. Start locally with `npm run dev`. Run `npm run lint` and `npm run build` to check and build it. Run `npm run preview` to test the build. The contents of `dist` are ready for static hosting.

## Catalogue

Edit `src/catalogue.ts` for the product list, sizes, finishes and enquiry number. The dedicated Aryan kitchen and vanity pages supplied the variants. The separate customizer listed different sizes for several series. This catalogue follows the kitchen page. Only Golden Vanity appeared on the vanity page. Size values are in inches. No unlisted depths, vanity sizes or prices have been added.

The bag stores selected variant IDs in browser storage where available. The contact action opens a WhatsApp draft using the original business phone number. Customers send it themselves. There is no account, payment processor or order database.

## Images and interaction

The website uses local fonts and WebP assets. See Photography.md for the built-in Imagegen prompts. Product renders should be checked against stock before publication.

GSAP handles the hero and scroll motion. Framer Motion reveals product cards and transitions between images. The optional Handmade 202 preview loads only on request. Three.js generates the bowl, rim and drain geometry. The four matte finishes use Spline on a local camera scene from `public/studio.splinecode`. Edit the procedural model in `src/Model.tsx`. The 3D viewer is illustrative and is not intended for installation measurements. Drag or use the arrow keys to rotate it. The runtime has a large on-demand bundle and may log a notice about its bundled Three.js or scene upgrade. Keep the lockfile and test the viewer before updating Spline.


## Customer stories

The first review is the double bowl sink review from Aryan’s homepage, credited to Rajesh Sharma, Mumbai. The displayed excerpt omits the original brand name. RUVATI labels the collection and the caption identifies this as a review of the parent company’s sink. Add another approved quote, author, city and product to the reviews array in src/Voices.tsx to enable the carousel controls. No review submission service is connected.

## Delivery network

The highlighted cities in src/cities.json are delivery destinations. Check delivery opens a WhatsApp draft for the customer to confirm their city and optional PIN code. No location is inferred and no message is sent automatically.

The state geometry in src/regions.json was simplified locally from the [same GeoJSON used by Aryan](https://github.com/datta07/INDIAN-SHAPEFILES/blob/master/INDIA/INDIA_STATES.geojson), using Aryan’s excluded-state list to classify each feature. The map works without a tile server. src/Relief.tsx renders the 3D surface and SVG borders. All 12 city markers have a matching option in the city selector.

Check before publication — Aryan’s headline says 20+ states, while its coverage logic marks 19 of the 37 map features, including territories, as covered. Both were carried over as supplied. The headline numbers in src/Network.tsx describe the shared business network.

## Interactive homepage

The homepage mounts one Three.js scene at a time. Drag to orbit, use the arrow keys to adjust the angle, or press Home to reset. Both kitchen slides continuously show running water. On Handmade 304, drag the spout to either bowl, click a bowl or use the Left bowl and Right bowl controls. Press L or R when the 3D model has focus. The stream tracks recent nozzle positions under gravity. The Golden Vanity has a clickable front and Open cabinet controls on the homepage and in the product details. Enter or Space on the active double bowl or vanity canvas switches the bowl or opens the cabinet. On touchscreens, horizontal drags rotate the product and vertical swipes scroll the page.

Use #golden-vanity or #double-bowl to link to a specific slide. Handmade 304’s photo choices and compatible size groups are defined in src/catalogue.ts.

The featured items are illustrative models based on the catalogue imagery. Confirm measurements, internal storage and fittings against current stock before publishing. The rooms, towels and accessories are styling elements. Devices without WebGL 2 use local renders of the open and closed cabinet and running water aimed at each bowl. These images switch on selection without live rotation or water simulation. Animation stops offscreen and when the page is hidden.

The controller is in src/LiveSink.tsx. Geometry and materials for both kitchens are in src/kitchen.ts. The water shader, droplets and expanding waves are in src/water.ts. A cached render of the kitchen is reused while the camera and mixer are stationary. The vanity geometry, lighting and hinged door are in src/vanity.ts.

The Handmade 202 finish comparison uses the same straight-sided geometry across all five finishes. Mirror Steel uses src/mirror.ts to trace reflections inside the bowl against a local panoramic texture. The other finishes use the Spline renderer. The camera angle carries over when a visitor switches materials.
