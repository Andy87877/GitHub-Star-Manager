"""OpenAPI 3.1.0 specification builder for GitHub Star Manager Swagger API.

Generates a single source-of-truth OpenAPI document consumed both by:
1. Static GitHub Pages Swagger UI (`web/swagger/` -> `web/api/openapi.json`)
2. Local Python HTTP API server (`python main.py --serve` -> `/docs`, `/api/openapi.json`)
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional


class OpenAPISpecBuilder:
    """Builds a compliant OpenAPI 3.1.0 specification document."""

    API_VERSION = "2.2.0"

    @classmethod
    def build(
        cls,
        *,
        server_url: str = ".",
        username: str = "Andy87877",
        extra_servers: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        servers: List[Dict[str, str]] = [
            {
                "url": server_url,
                "description": "目前站台（支援 GitHub Pages 靜態端點與本機 API 伺服器）",
            }
        ]
        if extra_servers:
            servers.extend(extra_servers)

        return {
            "openapi": "3.1.0",
            "info": {
                "title": f"{username} GitHub Star Manager API",
                "version": cls.API_VERSION,
                "description": (
                    "提供 GitHub Star 專案清單、多維統計分析與星群關聯圖譜之 RESTful / 靜態 JSON API。\n\n"
                    "- **Static Snapshot API（`.json`）**：隨專案同步自動產出並部署於 GitHub Pages，可直接在 Swagger UI 按下 **Try it out** 取得真實資料。\n"
                    "- **Live Query API**：啟動 `python main.py --serve` 後支援即時關鍵字、語言、Topic、分頁、單一節點鄰居與圖譜權重參數動態查詢。"
                ),
                "license": {
                    "name": "MIT License",
                    "identifier": "MIT",
                    "url": "https://opensource.org/licenses/MIT",
                },
                "contact": {
                    "name": username,
                    "url": f"https://github.com/{username}",
                },
            },
            "servers": servers,
            "tags": [
                {
                    "name": "Static Snapshot API",
                    "description": "GitHub Pages 與本機皆可直接執行的靜態 JSON 快照端點",
                },
                {
                    "name": "Live Query API",
                    "description": "本機伺服器 (`python main.py --serve`) 提供之即時篩選、分頁與動態圖譜端點",
                },
            ],
            "paths": {
                "/api/v1/meta.json": {
                    "get": {
                        "tags": ["Static Snapshot API"],
                        "operationId": "getStaticMeta",
                        "summary": "取得同步中繼資料快照 (Static JSON)",
                        "description": "回傳最近一次成功同步的時間、來源、總專案數與分類統計摘要。",
                        "responses": {
                            "200": {
                                "description": "成功取得同步中繼資料",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/SyncMeta"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/repositories.json": {
                    "get": {
                        "tags": ["Static Snapshot API"],
                        "operationId": "getStaticRepositories",
                        "summary": "取得完整收藏專案清單快照 (Static JSON)",
                        "description": "回傳所有已收錄 GitHub Star 專案的完整結構化陣列。",
                        "responses": {
                            "200": {
                                "description": "成功取得專案清單",
                                "content": {
                                    "application/json": {
                                        "schema": {
                                            "type": "array",
                                            "items": {"$ref": "#/components/schemas/Repository"},
                                        }
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/analytics.json": {
                    "get": {
                        "tags": ["Static Snapshot API"],
                        "operationId": "getStaticAnalytics",
                        "summary": "取得多維統計分析快照 (Static JSON)",
                        "description": "包含中位數／P90 Stars、Fork 比率、語言多指標分佈、星等區間、維護活躍度、收藏年齡差、熱門作者與 Topic 共現矩陣。",
                        "responses": {
                            "200": {
                                "description": "成功取得多維分析資料",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/AnalyticsReport"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/graph.json": {
                    "get": {
                        "tags": ["Static Snapshot API"],
                        "operationId": "getStaticGraph",
                        "summary": "取得星群關聯圖譜快照 (Static JSON)",
                        "description": "回傳節點、加權無向邊（共同 Topic／同作者）、BFS 連通分群與樞紐節點拓撲指標。",
                        "responses": {
                            "200": {
                                "description": "成功取得星群關聯圖譜",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/StarGraph"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/discovery.json": {
                    "get": {
                        "tags": ["Static Snapshot API"],
                        "operationId": "getStaticDiscovery",
                        "summary": "取得主題尋寶路線、6 軸技術雷達與每日精選快照 (Static JSON)",
                        "description": "回傳依真實收藏計算之 6 大主題尋寶路線、6 軸技術雷達分數與當日精選專案。",
                        "responses": {
                            "200": {
                                "description": "成功取得探索資料",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/DiscoveryReport"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/health": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getHealth",
                        "summary": "伺服器健康檢查",
                        "responses": {
                            "200": {
                                "description": "服務正常運行",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/HealthResponse"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/meta": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getLiveMeta",
                        "summary": "取得同步中繼資料",
                        "responses": {
                            "200": {
                                "description": "同步中繼資料",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/SyncMeta"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/repositories": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "queryRepositories",
                        "summary": "條件篩選與分頁查詢專案",
                        "parameters": [
                            {
                                "name": "q",
                                "in": "query",
                                "description": "關鍵字全文搜尋（名稱、描述、語言、Topic）",
                                "schema": {"type": "string"},
                            },
                            {
                                "name": "language",
                                "in": "query",
                                "description": "依程式語言篩選（可逗號分隔多選，例如 Python,TypeScript）",
                                "schema": {"type": "string"},
                            },
                            {
                                "name": "topic",
                                "in": "query",
                                "description": "依 Topic 篩選（可逗號分隔多選，例如 ai,llm）",
                                "schema": {"type": "string"},
                            },
                            {
                                "name": "topic_match",
                                "in": "query",
                                "description": "多選 Topic 匹配邏輯",
                                "schema": {"type": "string", "enum": ["any", "all"], "default": "any"},
                            },
                            {
                                "name": "archive",
                                "in": "query",
                                "description": "封存狀態篩選",
                                "schema": {
                                    "type": "string",
                                    "enum": ["active", "all", "archived"],
                                    "default": "active",
                                },
                            },
                            {
                                "name": "sort",
                                "in": "query",
                                "description": "排序方式",
                                "schema": {
                                    "type": "string",
                                    "enum": [
                                        "starred-desc",
                                        "stars-desc",
                                        "stars-asc",
                                        "created-desc",
                                        "created-asc",
                                        "updated-desc",
                                        "name-asc",
                                    ],
                                    "default": "starred-desc",
                                },
                            },
                            {
                                "name": "page",
                                "in": "query",
                                "description": "頁碼（1 起算）",
                                "schema": {"type": "integer", "minimum": 1, "default": 1},
                            },
                            {
                                "name": "page_size",
                                "in": "query",
                                "description": "每頁筆數（1–200）",
                                "schema": {
                                    "type": "integer",
                                    "minimum": 1,
                                    "maximum": 200,
                                    "default": 20,
                                },
                            },
                        ],
                        "responses": {
                            "200": {
                                "description": "分頁查詢結果",
                                "content": {
                                    "application/json": {
                                        "schema": {
                                            "$ref": "#/components/schemas/PaginatedRepositories"
                                        }
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/repositories/{owner}/{name}": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getRepositoryDetail",
                        "summary": "取得單一專案詳情與星群鄰居關聯",
                        "parameters": [
                            {
                                "name": "owner",
                                "in": "path",
                                "required": True,
                                "schema": {"type": "string"},
                            },
                            {
                                "name": "name",
                                "in": "path",
                                "required": True,
                                "schema": {"type": "string"},
                            },
                        ],
                        "responses": {
                            "200": {
                                "description": "專案詳情與關聯鄰居清單",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/RepositoryDetail"}
                                    }
                                },
                            },
                            "404": {
                                "description": "找不到指定專案",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/ErrorResponse"}
                                    }
                                },
                            },
                        },
                    }
                },
                "/api/v1/analytics": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getLiveAnalytics",
                        "summary": "即時計算多維統計分析",
                        "parameters": [
                            {
                                "name": "language",
                                "in": "query",
                                "description": "可選：僅針對指定語言子集計算分析",
                                "schema": {"type": "string"},
                            }
                        ],
                        "responses": {
                            "200": {
                                "description": "多維統計分析報告",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/AnalyticsReport"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/graph": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getLiveGraph",
                        "summary": "動態參數建置星群關聯圖譜",
                        "parameters": [
                            {
                                "name": "min_weight",
                                "in": "query",
                                "description": "最小關聯權重門檻（共同 Topic +3、同作者 +4、同語言 +1）",
                                "schema": {"type": "integer", "minimum": 1, "default": 2},
                            },
                            {
                                "name": "include_same_owner",
                                "in": "query",
                                "description": "是否連結同作者／同組織專案",
                                "schema": {"type": "boolean", "default": True},
                            },
                            {
                                "name": "include_same_language",
                                "in": "query",
                                "description": "是否連結同主要程式語言專案",
                                "schema": {"type": "boolean", "default": False},
                            },
                            {
                                "name": "max_edges_per_node",
                                "in": "query",
                                "description": "單一節點保留之最強邊上限",
                                "schema": {"type": "integer", "minimum": 1, "maximum": 30, "default": 8},
                            },
                            {
                                "name": "language",
                                "in": "query",
                                "description": "可選：只建構特定語言子圖",
                                "schema": {"type": "string"},
                            },
                        ],
                        "responses": {
                            "200": {
                                "description": "星群關聯圖譜資料",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/StarGraph"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/discovery": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getLiveDiscovery",
                        "summary": "即時計算主題尋寶路線、6 軸技術雷達與每日精選",
                        "responses": {
                            "200": {
                                "description": "探索路線與技術雷達資料",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/DiscoveryReport"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/duel": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "getStarDuel",
                        "summary": "抽取兩筆星數不重複之真實專案進行對決",
                        "parameters": [
                            {
                                "name": "seed",
                                "in": "query",
                                "description": "可選：整數隨機種子以重現特定對決組合",
                                "schema": {"type": "integer"},
                            }
                        ],
                        "responses": {
                            "200": {
                                "description": "對決雙方與真實星數差異",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/StarDuel"}
                                    }
                                },
                            }
                        },
                    }
                },
                "/api/v1/compare": {
                    "get": {
                        "tags": ["Live Query API"],
                        "operationId": "compareRepositories",
                        "summary": "並排比較兩個收藏專案的星數、年齡、共同標籤與關聯權重",
                        "parameters": [
                            {
                                "name": "a",
                                "in": "query",
                                "required": True,
                                "description": "第一個專案 fullName（例如 langgenius/dify）",
                                "schema": {"type": "string"},
                            },
                            {
                                "name": "b",
                                "in": "query",
                                "required": True,
                                "description": "第二個專案 fullName（例如 f/prompts.chat）",
                                "schema": {"type": "string"},
                            },
                        ],
                        "responses": {
                            "200": {
                                "description": "雙專案並排比較結果",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/RepositoryComparison"}
                                    }
                                },
                            },
                            "400": {
                                "description": "缺少必要參數或指定相同專案",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/ErrorResponse"}
                                    }
                                },
                            },
                            "404": {
                                "description": "其中至少一個專案不存在於收藏庫",
                                "content": {
                                    "application/json": {
                                        "schema": {"$ref": "#/components/schemas/ErrorResponse"}
                                    }
                                },
                            },
                        },
                    }
                },
            },
            "components": {
                "schemas": {
                    "Repository": {
                        "type": "object",
                        "required": ["name", "owner", "fullName", "url", "stars", "forks"],
                        "properties": {
                            "name": {"type": "string"},
                            "owner": {"type": "string"},
                            "fullName": {"type": "string", "example": "fastapi/fastapi"},
                            "url": {"type": "string", "format": "uri"},
                            "description": {"type": "string"},
                            "language": {"type": "string", "example": "Python"},
                            "topics": {"type": "array", "items": {"type": "string"}},
                            "stars": {"type": "integer"},
                            "forks": {"type": "integer"},
                            "isArchived": {"type": "boolean"},
                            "createdAt": {"type": "string"},
                            "starredAt": {"type": "string"},
                            "updatedAt": {"type": "string"},
                        },
                    },
                    "PaginatedRepositories": {
                        "type": "object",
                        "properties": {
                            "total": {"type": "integer"},
                            "page": {"type": "integer"},
                            "pageSize": {"type": "integer"},
                            "totalPages": {"type": "integer"},
                            "items": {
                                "type": "array",
                                "items": {"$ref": "#/components/schemas/Repository"},
                            },
                        },
                    },
                    "RepositoryDetail": {
                        "type": "object",
                        "properties": {
                            "repository": {"$ref": "#/components/schemas/Repository"},
                            "clusterId": {"type": "integer"},
                            "degree": {"type": "integer"},
                            "neighbors": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "fullName": {"type": "string"},
                                        "weight": {"type": "integer"},
                                        "sharedTopics": {"type": "array", "items": {"type": "string"}},
                                        "sameOwner": {"type": "boolean"},
                                        "sameLanguage": {"type": "boolean"},
                                    },
                                },
                            },
                        },
                    },
                    "GraphNode": {
                        "type": "object",
                        "properties": {
                            "id": {"type": "string"},
                            "fullName": {"type": "string"},
                            "language": {"type": "string"},
                            "stars": {"type": "integer"},
                            "forks": {"type": "integer"},
                            "degree": {"type": "integer"},
                            "weightedDegree": {"type": "integer"},
                            "clusterId": {"type": "integer"},
                        },
                    },
                    "GraphEdge": {
                        "type": "object",
                        "properties": {
                            "source": {"type": "string"},
                            "target": {"type": "string"},
                            "weight": {"type": "integer"},
                            "sharedTopics": {"type": "array", "items": {"type": "string"}},
                            "sameOwner": {"type": "boolean"},
                            "sameLanguage": {"type": "boolean"},
                            "reasons": {"type": "array", "items": {"type": "string"}},
                        },
                    },
                    "StarGraph": {
                        "type": "object",
                        "properties": {
                            "nodes": {
                                "type": "array",
                                "items": {"$ref": "#/components/schemas/GraphNode"},
                            },
                            "edges": {
                                "type": "array",
                                "items": {"$ref": "#/components/schemas/GraphEdge"},
                            },
                            "clusters": {"type": "array", "items": {"type": "object"}},
                            "metrics": {"type": "object"},
                            "config": {"type": "object"},
                        },
                    },
                    "AnalyticsReport": {
                        "type": "object",
                        "properties": {
                            "totalCount": {"type": "integer"},
                            "totalStars": {"type": "integer"},
                            "totalForks": {"type": "integer"},
                            "avgStars": {"type": "integer"},
                            "medianStars": {"type": "number"},
                            "p90Stars": {"type": "integer"},
                            "avgForkRatio": {"type": "number"},
                            "activeCount": {"type": "integer"},
                            "archivedCount": {"type": "integer"},
                            "uniqueLanguagesCount": {"type": "integer"},
                            "uniqueTopicsCount": {"type": "integer"},
                            "uniqueOwnersCount": {"type": "integer"},
                            "languageBreakdown": {"type": "object"},
                            "topTopics": {"type": "array", "items": {"type": "object"}},
                            "topicCooccurrences": {"type": "array", "items": {"type": "object"}},
                            "topOwners": {"type": "array", "items": {"type": "object"}},
                            "starTiers": {"type": "array", "items": {"type": "object"}},
                            "maintenanceHealth": {"type": "array", "items": {"type": "object"}},
                            "discoveryAge": {"type": "object"},
                            "starredByYear": {"type": "object"},
                            "starredByMonth": {"type": "object"},
                            "createdByYear": {"type": "object"},
                        },
                    },
                    "SyncMeta": {
                        "type": "object",
                        "properties": {
                            "username": {"type": "string"},
                            "profileUrl": {"type": "string"},
                            "generatedAt": {"type": "string"},
                            "formattedUpdatedAt": {"type": "string"},
                            "repositoryCount": {"type": "integer"},
                            "source": {"type": "string"},
                            "isLiveSnapshot": {"type": "boolean"},
                        },
                    },
                    "HealthResponse": {
                        "type": "object",
                        "properties": {
                            "status": {"type": "string", "example": "ok"},
                            "version": {"type": "string"},
                            "repositoryCount": {"type": "integer"},
                        },
                    },
                    "DiscoveryReport": {
                        "type": "object",
                        "properties": {
                            "date": {"type": "string"},
                            "totalCount": {"type": "integer"},
                            "dailyPick": {"type": "object"},
                            "radar": {"type": "array", "items": {"type": "object"}},
                            "trails": {"type": "array", "items": {"type": "object"}},
                        },
                    },
                    "StarDuel": {
                        "type": "object",
                        "properties": {
                            "left": {"$ref": "#/components/schemas/Repository"},
                            "right": {"$ref": "#/components/schemas/Repository"},
                            "winnerFullName": {"type": "string"},
                            "starDiff": {"type": "integer"},
                        },
                    },
                    "RepositoryComparison": {
                        "type": "object",
                        "properties": {
                            "left": {"$ref": "#/components/schemas/Repository"},
                            "right": {"$ref": "#/components/schemas/Repository"},
                            "comparison": {"type": "object"},
                        },
                    },
                    "ErrorResponse": {
                        "type": "object",
                        "properties": {
                            "error": {"type": "string"},
                            "status": {"type": "integer"},
                        },
                    },
                }
            },
        }
