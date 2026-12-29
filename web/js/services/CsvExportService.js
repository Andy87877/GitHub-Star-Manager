/**
 * CsvExportService (SRP)
 * Produces RFC-4180 compliant CSV output with spreadsheet formula-prefix escaping.
 */

export class CsvExportService {
  static csvSafe(value) {
    let text = String(value ?? '');
    if (/^[\t\r ]*[=+\-@]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replaceAll('"', '""')}"`;
  }

  serialize(repositories, getNote = () => '') {
    const csvSafe = CsvExportService.csvSafe;
    const rows = repositories.map(repo =>
      [
        repo.fullName,
        repo.url,
        repo.language,
        repo.topics.join(' '),
        repo.stars,
        repo.forks,
        repo.createdAt,
        repo.starredAt,
        repo.updatedAt,
        repo.description,
        getNote(repo.fullName)
      ]
        .map(csvSafe)
        .join(',')
    );

    return [
      'Repository,URL,Language,Topics,Stars,Forks,Created At,Starred At,Updated At,Description,Notes',
      ...rows
    ].join('\r\n');
  }
}
