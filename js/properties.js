'use strict';
/* Generated from project.json by tools/gen_properties.py — do not edit by hand */
const WE_PROPERTIES = {
 "schemecolor": {
  "order": 0,
  "text": "ui_browse_properties_scheme_color",
  "type": "color",
  "value": "0.88 0.2 0.16"
 },
 "camera": {
  "order": 1,
  "text": "Camera in a race",
  "type": "combo",
  "value": "tv",
  "options": [
   {
    "label": "Broadcast (the director)",
    "value": "tv"
   },
   {
    "label": "Helicopter",
    "value": "heli"
   },
   {
    "label": "Behind your car",
    "value": "car"
   },
   {
    "label": "Overview: the whole track from afar",
    "value": "over"
   }
  ]
 },
 "follow": {
  "order": 2,
  "text": "The cameras follow",
  "type": "combo",
  "value": "all",
  "options": [
   {
    "label": "The action, as a director would",
    "value": "all"
   },
   {
    "label": "Only your cars",
    "value": "mine"
   }
  ],
  "condition": "camera.value == 'tv' || camera.value == 'heli'"
 },
 "labels": {
  "order": 3,
  "text": "Drivers' labels over the cars",
  "type": "bool",
  "value": true,
  "condition": "camera.value != 'over'"
 },
 "hud": {
  "order": 4,
  "text": "Race graphics (order, map, radio)",
  "type": "bool",
  "value": true
 },
 "start": {
  "order": 5,
  "text": "The start",
  "type": "combo",
  "value": "random",
  "options": [
   {
    "label": "Either, as the event has it (shown when you pick it)",
    "value": "random"
   },
   {
    "label": "Standing: from the grid, on the lights",
    "value": "standing"
   },
   {
    "label": "Rolling: two by two behind the safety car",
    "value": "rolling"
   }
  ]
 },
 "manager": {
  "order": 10,
  "text": "When you are not looking",
  "type": "combo",
  "value": "off",
  "options": [
   {
    "label": "The team manager runs the team",
    "value": "all"
   },
   {
    "label": "The manager only picks the next race",
    "value": "race"
   },
   {
    "label": "The team waits for you",
    "value": "off"
   }
  ]
 },
 "wait": {
  "order": 11,
  "text": "The manager waits for you, s",
  "type": "slider",
  "min": 15,
  "max": 600,
  "value": 90,
  "condition": "manager.value != 'off'"
 },
 "quality": {
  "order": 20,
  "text": "Picture (reloads)",
  "type": "combo",
  "value": "auto",
  "options": [
   {
    "label": "Auto",
    "value": "auto"
   },
   {
    "label": "High: smooth edges, large shadows",
    "value": "high"
   },
   {
    "label": "Low: for integrated graphics",
    "value": "low"
   }
  ]
 },
 "timemode": {
  "order": 21,
  "text": "Time of day",
  "type": "combo",
  "value": "real",
  "options": [
   {
    "label": "Your clock",
    "value": "real"
   },
   {
    "label": "Fixed",
    "value": "fixed"
   }
  ]
 },
 "fixedhour": {
  "order": 22,
  "text": "Hour",
  "type": "slider",
  "min": 0,
  "max": 23.5,
  "value": 15,
  "fraction": true,
  "precision": 1,
  "condition": "timemode.value == 'fixed'"
 },
 "volume": {
  "order": 30,
  "text": "Sound, % (0: silent)",
  "type": "slider",
  "min": 0,
  "max": 100,
  "value": 0
 },
 "savecode": {
  "order": 91,
  "text": "Save code (paste a code here to import it)",
  "type": "textinput",
  "value": ""
 },
 "saveqr": {
  "order": 92,
  "text": "Save QR image (pick an image to import it)",
  "type": "file",
  "value": ""
 }
};
