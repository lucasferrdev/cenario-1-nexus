const automatedRequirements = require('./automated-requirements');

class RequirementReporter {
  onRunComplete(_contexts, results) {
    const counts = Object.fromEntries(automatedRequirements.map((code) => [code, { passed: 0, failed: 0, skipped: 0 }]));

    for (const suite of results.testResults) {
      for (const test of suite.testResults || []) {
        const codes = test.fullName.match(/\bR\d{2}\b/g) || [];
        for (const code of new Set(codes)) {
          if (!counts[code]) continue;
          if (test.status === 'passed') counts[code].passed += 1;
          else if (test.status === 'failed') counts[code].failed += 1;
          else counts[code].skipped += 1;
        }
      }
    }

    const lines = automatedRequirements.map((code) => {
      const { passed, failed, skipped } = counts[code];
      return `  ${code}: ${passed} passaram, ${failed} falharam${skipped ? `, ${skipped} ignorados` : ''}`;
    });
    const totalPassed = results.numPassedTests;
    const totalFailed = results.numFailedTests;

    console.log(`\nResultado por requisito (testes identificados no nome):\n${lines.join('\n')}`);
    console.log(`Total: ${totalPassed} testes passaram; ${totalFailed} falharam.\n`);
  }
}

module.exports = RequirementReporter;
