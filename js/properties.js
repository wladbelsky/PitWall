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
  ]
 },
 "follow": {
  "order": 2,
  "text": "Cameras follow",
  "type": "combo",
  "value": "all",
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
  "condition": "camera.value == 'tv' || camera.value == 'heli'"
 },
 "labels": {
  "order": 3,
  "text": "Driver labels",
  "type": "bool",
  "value": true,
  "condition": "camera.value != 'over'"
 },
 "hud": {
  "order": 4,
  "text": "Race graphics",
  "type": "bool",
  "value": true
 },
 "start": {
  "order": 5,
  "text": "Race start",
  "type": "combo",
  "value": "random",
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
  ]
 },
 "manager": {
  "order": 10,
  "text": "Team manager",
  "type": "combo",
  "value": "off",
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
  ]
 },
 "wait": {
  "order": 11,
  "text": "Manager waits, s",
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
    "label": "High",
    "value": "high"
   },
   {
    "label": "Low",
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
  "text": "Sound, %",
  "type": "slider",
  "min": 0,
  "max": 100,
  "value": 0
 },
 "taskbar": {
  "order": 31,
  "text": "Taskbar space, px",
  "type": "slider",
  "min": 0,
  "max": 120,
  "value": 48
 },
 "savecode": {
  "order": 91,
  "text": "Import save code",
  "type": "textinput",
  "value": ""
 },
 "saveqr": {
  "order": 92,
  "text": "Import save QR",
  "type": "file",
  "value": ""
 }
};
