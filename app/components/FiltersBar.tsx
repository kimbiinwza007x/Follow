// แถวตัวกรอง: สถานะ / ตอบหรือยัง / ผู้รับผิดชอบ / หัวข้อ / ค้นหาข้อความ / ช่วงวันที่

import MultiSelectFilter from './MultiSelectFilter';
import DateRangePicker from './DateRangePicker';

type FiltersBarProps = {
  statusOptions: string[];
  filterStatuses: string[];
  setFilterStatuses: (values: string[]) => void;
  filterAnswerOptions: string[];
  filterAnswers: string[];
  setFilterAnswers: (values: string[]) => void;
  personOptions: string[];
  filterPersons: string[];
  setFilterPersons: (values: string[]) => void;
  filterTopicOptions: string[];
  filterTopics: string[];
  setFilterTopics: (values: string[]) => void;
  search: string;
  setSearch: (value: string) => void;
  filterDateFrom: string;
  filterDateTo: string;
  onApplyDateRange: (from: string, to: string) => void;
  onReset: () => void;
};

export default function FiltersBar({
  statusOptions,
  filterStatuses,
  setFilterStatuses,
  filterAnswerOptions,
  filterAnswers,
  setFilterAnswers,
  personOptions,
  filterPersons,
  setFilterPersons,
  filterTopicOptions,
  filterTopics,
  setFilterTopics,
  search,
  setSearch,
  filterDateFrom,
  filterDateTo,
  onApplyDateRange,
  onReset,
}: FiltersBarProps) {
  return (
    <section className="filters">
      <div className="filters-grid">
      <MultiSelectFilter label="สถานะ" options={statusOptions} selected={filterStatuses} onChange={setFilterStatuses} />
      <MultiSelectFilter label="ตอบหรือยัง" options={filterAnswerOptions} selected={filterAnswers} onChange={setFilterAnswers} />
      <MultiSelectFilter label="ผู้รับผิดชอบ" options={personOptions} selected={filterPersons} onChange={setFilterPersons} />
      <MultiSelectFilter label="หัวข้อ" options={filterTopicOptions} selected={filterTopics} onChange={setFilterTopics} />
      </div>
      <input
        type="text"
        placeholder="ค้นหาหน่วยงาน"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <DateRangePicker from={filterDateFrom} to={filterDateTo} onApply={onApplyDateRange} />
      <button type="button" className="filters-reset" onClick={onReset}>ล้างตัวกรอง</button>
    </section>
  );
}
