export const TOOLS = {
  "website_get_record": {
    "type": "function",
    "function": {
      "name": "website_get_record",
      "description": "Read the attributed dataset snapshot and its metadata. Check whether synthetic is true. Changes nothing.",
      "parameters": {
        "type": "object",
        "properties": {},
        "additionalProperties": false
      }
    }
  },
  "website_get_comparison": {
    "type": "function",
    "function": {
      "name": "website_get_comparison",
      "description": "Read the exact last visitor-approved comparison receipt; not_run or cancelled means there is no approved comparison. Does not trigger a peer call.",
      "parameters": {
        "type": "object",
        "properties": {},
        "additionalProperties": false
      }
    }
  },
  "publisher_b": {
    "type": "function",
    "function": {
      "name": "publisher_b",
      "description": "Hand off to the Paired demo publisher network. Provide a natural-language request.",
      "parameters": {
        "type": "object",
        "properties": {
          "request": {
            "type": "string",
            "description": "The request to handle."
          }
        },
        "required": [
          "request"
        ]
      }
    }
  },
  "render_cruse": {
    "type": "function",
    "function": {
      "name": "render_cruse",
      "description": "Create the CRUSE widgets for this response. Use this to show a consolidated form when several answers are needed, or a table, choice, report or other supported component. Widgets are preserved even if your final answer is plain text. This collects input or presents information; it does not execute website operations.",
      "parameters": {
        "type": "object",
        "required": [
          "presentation"
        ],
        "additionalProperties": false,
        "properties": {
          "presentation": {
            "type": "object",
            "required": [
              "version",
              "components"
            ],
            "additionalProperties": false,
            "properties": {
              "version": {
                "type": "integer",
                "enum": [
                  1
                ]
              },
              "components": {
                "type": "array",
                "minItems": 1,
                "items": {
                  "type": "object"
                }
              }
            }
          }
        }
      }
    }
  },
  "publisher_a": {
    "type": "function",
    "function": {
      "name": "publisher_a",
      "description": "Hand off to the Paired demo publisher network. Provide a natural-language request.",
      "parameters": {
        "type": "object",
        "properties": {
          "request": {
            "type": "string",
            "description": "The request to handle."
          }
        },
        "required": [
          "request"
        ]
      }
    }
  }
};
