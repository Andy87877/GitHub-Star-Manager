*** Settings ***
Documentation     Swagger OpenAPI 3.1 live test suite integration and static API snapshot mathematical consistency tests.
Library           Collections
Library           OperatingSystem
Library           Process

*** Variables ***
${PYTHON_BIN}    python

*** Test Cases ***
Dedicated Swagger API HTTP Test Suite Passes Completely
    [Documentation]    Execute tests/api/test_swagger_api.py covering every declared OpenAPI 3.1 endpoint.
    ${result}=    Run Process
    ...    ${PYTHON_BIN}
    ...    -m
    ...    unittest
    ...    discover
    ...    -s
    ...    tests/api
    ...    -v
    ...    cwd=${CURDIR}${/}..
    Should Be Equal As Integers    ${result.rc}    0
    Should Contain    ${result.stderr}    OK

Swagger UI Page And Offline Explorer Exist And Reference OpenAPI Spec
    File Should Exist    ${CURDIR}${/}..${/}web${/}swagger${/}index.html
    File Should Exist    ${CURDIR}${/}..${/}web${/}swagger${/}explorer.js
    ${html}=        Get File    ${CURDIR}${/}..${/}web${/}swagger${/}index.html
    ${explorer}=    Get File    ${CURDIR}${/}..${/}web${/}swagger${/}explorer.js
    Should Contain    ${html}    swagger-ui
    Should Contain    ${html}    OpenAPI 3.1.0
    Should Contain    ${explorer}    ../api/openapi.json
    Should Contain    ${explorer}    mountFallbackExplorer

Static OpenAPI 3_1 Specification Uses MIT License And Documents All Endpoints
    ${spec_raw}=    Get File    ${CURDIR}${/}..${/}web${/}api${/}openapi.json
    ${spec}=        Evaluate    json.loads($spec_raw)    modules=json
    Should Be Equal    ${spec['openapi']}    3.1.0
    Should Be Equal    ${spec['info']['license']['name']}    MIT License
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/repositories.json
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/analytics.json
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/graph.json
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/discovery.json
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/repositories
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/graph
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/analytics
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/discovery
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/duel
    Dictionary Should Contain Key    ${spec['paths']}    /api/v1/compare

Static API Snapshots Are Mathematically Consistent With Stars Dataset
    ${stars_raw}=        Get File    ${CURDIR}${/}..${/}web${/}data${/}stars.json
    ${api_repos_raw}=    Get File    ${CURDIR}${/}..${/}web${/}api${/}v1${/}repositories.json
    ${analytics_raw}=    Get File    ${CURDIR}${/}..${/}web${/}api${/}v1${/}analytics.json
    ${graph_raw}=        Get File    ${CURDIR}${/}..${/}web${/}api${/}v1${/}graph.json
    ${discovery_raw}=    Get File    ${CURDIR}${/}..${/}web${/}api${/}v1${/}discovery.json
    ${stars}=            Evaluate    json.loads($stars_raw)        modules=json
    ${api_repos}=        Evaluate    json.loads($api_repos_raw)    modules=json
    ${analytics}=        Evaluate    json.loads($analytics_raw)    modules=json
    ${graph}=            Evaluate    json.loads($graph_raw)        modules=json
    ${discovery}=        Evaluate    json.loads($discovery_raw)    modules=json

    Should Be True    len($api_repos) == len($stars)
    Should Be True    $analytics['totalCount'] == len($stars)
    Should Be True    sum(t['count'] for t in $analytics['starTiers']) == len($stars)
    Should Be True    sum(h['count'] for h in $analytics['maintenanceHealth']) == len($stars)
    Should Be True    sum(b['count'] for b in $analytics['discoveryAge']['buckets']) == len($stars)
    Should Be True    $graph['metrics']['nodeCount'] == len($stars)
    Should Be True    sum(n['degree'] for n in $graph['nodes']) == 2 * len($graph['edges'])
    Should Be True    $discovery['totalCount'] == len($stars)
    Should Be True    len($discovery['radar']) == 6
    Should Be True    len($discovery['trails']) == 6
