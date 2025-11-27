import {
  AggregateBases,
  NationalInsuranceSystem,
  PolicyLevers,
} from "./types";

export interface NiResult {
  total: number;
  employee: number;
  employer: number;
}

/**
 * Computes baseline National Insurance revenue from aggregate bases.
 *
 * Simplification: uses average effective rates rather than modelling
 * the full threshold structure. The bases are calibrated so that
 * base × rate ≈ actual revenue.
 */
export function computeNiBaseline(
  bases: AggregateBases,
  niSystem: NationalInsuranceSystem
): NiResult {
  // Employee NI: main rate up to UEL, then reduced rate above
  // Using simplified effective rate on the aggregate base
  const effectiveEmployeeRate =
    (niSystem.employeeMainRate + niSystem.employeeUelRate) / 2;
  const employee = bases.niBaseEmployee * effectiveEmployeeRate;

  // Employer NI at flat rate
  const employer = bases.niBaseEmployer * niSystem.employerRate;

  return {
    total: employee + employer,
    employee,
    employer,
  };
}

/**
 * Computes reformed NI revenue.
 * If abolishNi is true, employee NI is zeroed.
 * If employmentTaxRate is set, employer NI is replaced with that rate.
 */
export function computeNiReform(
  bases: AggregateBases,
  niSystem: NationalInsuranceSystem,
  levers: PolicyLevers
): NiResult {
  let employee = 0;
  let employer = 0;

  // Employee NI: abolished if abolishNi is true
  if (!levers.abolishNi) {
    const effectiveEmployeeRate =
      (niSystem.employeeMainRate + niSystem.employeeUelRate) / 2;
    employee = bases.niBaseEmployee * effectiveEmployeeRate;
  }

  // Employer NI: use employmentTaxRate if set, otherwise use baseline (or zero if abolished)
  if (levers.employmentTaxRate !== undefined && levers.employmentTaxRate !== null) {
    // Use the new employment tax rate
    employer = bases.niBaseEmployer * levers.employmentTaxRate;
  } else if (!levers.abolishNi) {
    // Keep baseline employer NI
    employer = bases.niBaseEmployer * niSystem.employerRate;
  }
  // If abolishNi and no employmentTaxRate, employer stays 0

  return {
    total: employee + employer,
    employee,
    employer,
  };
}
