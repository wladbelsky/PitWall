'use strict';
/* Generated from project.json by tools/gen_properties.py — do not edit by hand */
const WE_PROPERTIES = {
 "camera": {
  "index": 0,
  "options": [
   {
    "label": "Broadcast",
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
    "label": "Whole track",
    "value": "over"
   }
  ],
  "order": 100,
  "text": "Camera in a race",
  "type": "combo",
  "value": "tv"
 },
 "fixedhour": {
  "condition": "timemode.value == 'fixed'",
  "fraction": true,
  "index": 9,
  "max": 23.5,
  "min": 0,
  "order": 109,
  "precision": 1,
  "text": "Hour",
  "type": "slider",
  "value": 15
 },
 "follow": {
  "condition": "camera.value == 'tv' || camera.value == 'heli'",
  "index": 1,
  "options": [
   {
    "label": "All the action",
    "value": "all"
   },
   {
    "label": "Your cars only",
    "value": "mine"
   }
  ],
  "order": 101,
  "text": "Cameras follow",
  "type": "combo",
  "value": "all"
 },
 "hud": {
  "index": 3,
  "order": 103,
  "text": "Race graphics",
  "type": "bool",
  "value": true
 },
 "labels": {
  "condition": "camera.value != 'over'",
  "index": 2,
  "order": 102,
  "text": "Driver labels",
  "type": "bool",
  "value": true
 },
 "manager": {
  "index": 5,
  "options": [
   {
    "label": "Runs everything",
    "value": "all"
   },
   {
    "label": "Races & sponsors",
    "value": "race"
   },
   {
    "label": "Off (team waits)",
    "value": "off"
   }
  ],
  "order": 105,
  "text": "Team manager",
  "type": "combo",
  "value": "off"
 },
 "quality": {
  "index": 7,
  "options": [
   {
    "label": "Auto",
    "value": "auto"
   },
   {
    "label": "High",
    "value": "high"
   },
   {
    "label": "Low",
    "value": "low"
   }
  ],
  "order": 107,
  "text": "Picture (reloads)",
  "type": "combo",
  "value": "auto"
 },
 "savecode": {
  "index": 11,
  "order": 111,
  "text": "Import save code",
  "type": "textinput",
  "value": ""
 },
 "schemecolor": {
  "order": 0,
  "text": "ui_browse_properties_scheme_color",
  "type": "color",
  "value": "0.88 0.2 0.16"
 },
 "start": {
  "index": 4,
  "options": [
   {
    "label": "Per event",
    "value": "random"
   },
   {
    "label": "Standing",
    "value": "standing"
   },
   {
    "label": "Rolling",
    "value": "rolling"
   }
  ],
  "order": 104,
  "text": "Race start",
  "type": "combo",
  "value": "random"
 },
 "taskbar": {
  "index": 10,
  "max": 120,
  "min": 0,
  "order": 110,
  "text": "Taskbar space, px",
  "type": "slider",
  "value": 48
 },
 "timemode": {
  "index": 8,
  "options": [
   {
    "label": "Your clock",
    "value": "real"
   },
   {
    "label": "Fixed",
    "value": "fixed"
   }
  ],
  "order": 108,
  "text": "Time of day",
  "type": "combo",
  "value": "real"
 },
 "wait": {
  "condition": "manager.value != 'off'",
  "index": 6,
  "max": 600,
  "min": 15,
  "order": 106,
  "text": "Manager waits, s",
  "type": "slider",
  "value": 90
 }
};
