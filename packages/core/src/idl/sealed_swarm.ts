/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/sealed_swarm.json`.
 */
export type SealedSwarm = {
  "address": "5niLvxKGpe1UiWEeUyRBYCM4TgjJaSU4CBFUmt1ihvap",
  "metadata": {
    "name": "sealedSwarm",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Created with Anchor"
  },
  "instructions": [
    {
      "name": "commitRun",
      "discriminator": [
        56,
        156,
        109,
        85,
        156,
        162,
        63,
        150
      ],
      "accounts": [
        {
          "name": "forecaster",
          "writable": true,
          "signer": true,
          "relations": [
            "forecast"
          ]
        },
        {
          "name": "question",
          "relations": [
            "forecast"
          ]
        },
        {
          "name": "forecast",
          "writable": true
        },
        {
          "name": "run",
          "writable": true
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u8"
        },
        {
          "name": "logRoot",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "commitment",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "createQuestion",
      "discriminator": [
        222,
        74,
        49,
        30,
        160,
        220,
        179,
        27
      ],
      "accounts": [
        {
          "name": "creator",
          "writable": true,
          "signer": true
        },
        {
          "name": "question",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  113,
                  117,
                  101,
                  115,
                  116,
                  105,
                  111,
                  110
                ]
              },
              {
                "kind": "account",
                "path": "creator"
              },
              {
                "kind": "arg",
                "path": "id"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "id",
          "type": "u64"
        },
        {
          "name": "questionHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "uri",
          "type": "string"
        },
        {
          "name": "deadline",
          "type": "i64"
        },
        {
          "name": "resolution",
          "type": {
            "defined": {
              "name": "resolution"
            }
          }
        }
      ]
    },
    {
      "name": "preregister",
      "discriminator": [
        251,
        75,
        194,
        33,
        96,
        203,
        233,
        149
      ],
      "accounts": [
        {
          "name": "forecaster",
          "writable": true,
          "signer": true
        },
        {
          "name": "question"
        },
        {
          "name": "recipe",
          "writable": true
        },
        {
          "name": "forecast",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  102,
                  111,
                  114,
                  101,
                  99,
                  97,
                  115,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "question"
              },
              {
                "kind": "account",
                "path": "forecaster"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "seedHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        },
        {
          "name": "nRuns",
          "type": "u8"
        }
      ]
    },
    {
      "name": "registerRecipe",
      "discriminator": [
        133,
        15,
        44,
        126,
        78,
        133,
        153,
        208
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "recipe",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  105,
                  112,
                  101
                ]
              },
              {
                "kind": "arg",
                "path": "recipeHash"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "recipeHash",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "resolveQuestion",
      "discriminator": [
        52,
        32,
        224,
        179,
        180,
        8,
        0,
        246
      ],
      "accounts": [
        {
          "name": "resolver",
          "signer": true
        },
        {
          "name": "question",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "outcome",
          "type": "bool"
        }
      ]
    },
    {
      "name": "resolveWithPyth",
      "discriminator": [
        19,
        196,
        14,
        12,
        198,
        43,
        90,
        118
      ],
      "accounts": [
        {
          "name": "question",
          "writable": true
        },
        {
          "name": "priceUpdate"
        }
      ],
      "args": []
    },
    {
      "name": "revealRun",
      "discriminator": [
        190,
        185,
        109,
        42,
        81,
        74,
        245,
        143
      ],
      "accounts": [
        {
          "name": "forecaster",
          "signer": true,
          "relations": [
            "forecast"
          ]
        },
        {
          "name": "question",
          "relations": [
            "forecast"
          ]
        },
        {
          "name": "forecast",
          "writable": true
        },
        {
          "name": "run",
          "writable": true
        }
      ],
      "args": [
        {
          "name": "index",
          "type": "u8"
        },
        {
          "name": "probBps",
          "type": "u16"
        },
        {
          "name": "salt",
          "type": {
            "array": [
              "u8",
              32
            ]
          }
        }
      ]
    },
    {
      "name": "scoreForecast",
      "discriminator": [
        119,
        184,
        129,
        203,
        92,
        142,
        99,
        160
      ],
      "accounts": [
        {
          "name": "question",
          "relations": [
            "forecast"
          ]
        },
        {
          "name": "forecast",
          "writable": true
        },
        {
          "name": "recipe",
          "writable": true,
          "relations": [
            "forecast"
          ]
        }
      ],
      "args": []
    }
  ],
  "accounts": [
    {
      "name": "forecast",
      "discriminator": [
        249,
        253,
        125,
        195,
        175,
        165,
        123,
        36
      ]
    },
    {
      "name": "question",
      "discriminator": [
        111,
        22,
        150,
        220,
        181,
        122,
        118,
        127
      ]
    },
    {
      "name": "recipe",
      "discriminator": [
        10,
        162,
        156,
        100,
        56,
        193,
        205,
        77
      ]
    },
    {
      "name": "run",
      "discriminator": [
        199,
        54,
        155,
        86,
        235,
        115,
        246,
        189
      ]
    }
  ],
  "events": [
    {
      "name": "forecastScored",
      "discriminator": [
        175,
        3,
        153,
        75,
        236,
        220,
        102,
        163
      ]
    },
    {
      "name": "runCommitted",
      "discriminator": [
        130,
        38,
        253,
        233,
        22,
        17,
        75,
        151
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "deadlineInPast",
      "msg": "Deadline must be in the future"
    },
    {
      "code": 6001,
      "name": "deadlinePassed",
      "msg": "The question deadline has passed"
    },
    {
      "code": 6002,
      "name": "invalidRunCount",
      "msg": "n_runs must be between 1 and 16"
    },
    {
      "code": 6003,
      "name": "runOutOfOrder",
      "msg": "Runs must be committed in order"
    },
    {
      "code": 6004,
      "name": "runIndexOutOfRange",
      "msg": "Run index is out of range"
    },
    {
      "code": 6005,
      "name": "tooEarly",
      "msg": "Too early: the deadline has not passed yet"
    },
    {
      "code": 6006,
      "name": "invalidProbability",
      "msg": "Probability must be between 0 and 10000 basis points"
    },
    {
      "code": 6007,
      "name": "commitmentMismatch",
      "msg": "Revealed value does not match the commitment"
    },
    {
      "code": 6008,
      "name": "alreadyRevealed",
      "msg": "Run already revealed"
    },
    {
      "code": 6009,
      "name": "unauthorized",
      "msg": "Signer is not allowed to do this"
    },
    {
      "code": 6010,
      "name": "alreadyResolved",
      "msg": "Question already resolved"
    },
    {
      "code": 6011,
      "name": "notResolved",
      "msg": "Question is not resolved yet"
    },
    {
      "code": 6012,
      "name": "alreadyScored",
      "msg": "Forecast already scored"
    },
    {
      "code": 6013,
      "name": "wrongResolutionKind",
      "msg": "Question uses a different resolution kind"
    },
    {
      "code": 6014,
      "name": "feedMismatch",
      "msg": "Price feed does not match the question"
    },
    {
      "code": 6015,
      "name": "stalePrice",
      "msg": "Price was not published inside the resolution window"
    },
    {
      "code": 6016,
      "name": "invalidPriceAccount",
      "msg": "Price account is not a fully verified Pyth PriceUpdateV2"
    },
    {
      "code": 6017,
      "name": "revealWindowOpen",
      "msg": "Reveal window still open and not every run is revealed"
    },
    {
      "code": 6018,
      "name": "invalidExpo",
      "msg": "Price exponent out of range"
    },
    {
      "code": 6019,
      "name": "uriTooLong",
      "msg": "URI is too long"
    }
  ],
  "types": [
    {
      "name": "forecast",
      "docs": [
        "A pre-registered experiment: N sealed runs of one recipe on one seed."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "question",
            "type": "pubkey"
          },
          {
            "name": "forecaster",
            "type": "pubkey"
          },
          {
            "name": "recipe",
            "type": "pubkey"
          },
          {
            "name": "seedHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "nRuns",
            "type": "u8"
          },
          {
            "name": "committed",
            "type": "u8"
          },
          {
            "name": "revealed",
            "type": "u8"
          },
          {
            "name": "probSumBps",
            "type": "u32"
          },
          {
            "name": "minBps",
            "type": "u16"
          },
          {
            "name": "maxBps",
            "type": "u16"
          },
          {
            "name": "scored",
            "type": "bool"
          },
          {
            "name": "brierBps",
            "type": "u16"
          },
          {
            "name": "createdAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "forecastScored",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "forecast",
            "type": "pubkey"
          },
          {
            "name": "brierBps",
            "type": "u16"
          },
          {
            "name": "complete",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "question",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "creator",
            "type": "pubkey"
          },
          {
            "name": "id",
            "type": "u64"
          },
          {
            "name": "questionHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "uri",
            "type": "string"
          },
          {
            "name": "deadline",
            "type": "i64"
          },
          {
            "name": "resolution",
            "type": {
              "defined": {
                "name": "resolution"
              }
            }
          },
          {
            "name": "outcome",
            "type": {
              "option": "bool"
            }
          },
          {
            "name": "resolvedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "recipe",
      "docs": [
        "A simulation recipe (engine, model, settings). Accumulates a public track record."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "recipeHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "forecasts",
            "type": "u32"
          },
          {
            "name": "scored",
            "type": "u32"
          },
          {
            "name": "incomplete",
            "type": "u32"
          },
          {
            "name": "brierSumBps",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "resolution",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "resolver",
            "fields": [
              {
                "name": "resolver",
                "type": "pubkey"
              }
            ]
          },
          {
            "name": "pythAbove",
            "fields": [
              {
                "name": "feedId",
                "type": {
                  "array": [
                    "u8",
                    32
                  ]
                }
              },
              {
                "name": "threshold",
                "type": "i64"
              },
              {
                "name": "expo",
                "type": "i32"
              }
            ]
          }
        ]
      }
    },
    {
      "name": "run",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "forecast",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "logRoot",
            "docs": [
              "Merkle root of the run's simulation log (actions.jsonl)."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "commitment",
            "docs": [
              "sha256(prob_bps u16 LE || salt)"
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "committedAt",
            "type": "i64"
          },
          {
            "name": "revealed",
            "type": "bool"
          },
          {
            "name": "probBps",
            "type": "u16"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "runCommitted",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "forecast",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u8"
          },
          {
            "name": "logRoot",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    }
  ]
};
