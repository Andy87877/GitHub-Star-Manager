*** Settings ***
Documentation     Robot Framework integration suite for Unit Tests and Performance Benchmarks.
Library           Process
Library           OperatingSystem

*** Variables ***
${PYTHON_BIN}    python

*** Test Cases ***
Python Unit Test Suite Passes Completely
    [Documentation]    Verify all Python OOP/SOLID/MVC unit tests pass under tests/unit/.
    ${result}=    Run Process
    ...    ${PYTHON_BIN}
    ...    -m
    ...    unittest
    ...    discover
    ...    -s
    ...    tests/unit
    ...    -v
    ...    cwd=${CURDIR}${/}..
    Should Be Equal As Integers    ${result.rc}    0
    Should Contain    ${result.stderr}    OK

Performance Benchmark Suite Meets Latency And Anti Jank SLAs
    [Documentation]    Verify ETL pipeline latency benchmarks (up to 5,000 repos) and frontend zero-lag invariants.
    ${result}=    Run Process
    ...    ${PYTHON_BIN}
    ...    -m
    ...    unittest
    ...    discover
    ...    -s
    ...    tests/performance
    ...    -v
    ...    cwd=${CURDIR}${/}..
    Should Be Equal As Integers    ${result.rc}    0
    Should Contain    ${result.stderr}    OK
    File Should Exist    ${CURDIR}${/}..${/}artifacts${/}perf-reports${/}benchmark.json
    ${report}=    Get File    ${CURDIR}${/}..${/}artifacts${/}perf-reports${/}benchmark.json
    Should Contain    ${report}    "realSnapshotPipelineMs"
    Should Contain    ${report}    "categorize5000ReposMs"
    Should Contain    ${report}    "frontendSourceBytes"
