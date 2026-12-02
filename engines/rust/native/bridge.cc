// ABI bridge only. Domain rules, model construction and orchestration live in Rust.
#include <cmath>
#include <cstdlib>
#include <cstring>
#include <limits>
#include <mutex>
#include <string>
#include "ortools/sat/cp_model.pb.h"
#include "ortools/sat/cp_model_solver.h"
#include "ortools/sat/model.h"
#include "ortools/sat/sat_parameters.pb.h"
#include "ortools/util/time_limit.h"

extern "C" int dmin_solve(const void* input, int input_len,
                           const void* parameters, int parameters_len,
                           long long fee_weight, void** output, int* output_len) {
  using namespace operations_research;
  using namespace operations_research::sat;
  *output = nullptr;
  *output_len = 0;
  CpModelProto proto;
  SatParameters params;
  if (!proto.ParseFromArray(input, input_len) ||
      !params.ParseFromArray(parameters, parameters_len)) return 1;
  Model model;
  model.Add(NewSatParameters(params));
  std::mutex mutex;
  double objective = std::numeric_limits<double>::infinity();
  double bound = -std::numeric_limits<double>::infinity();
  auto check = [&]() {
    if (fee_weight > 0 && std::isfinite(objective) &&
        bound > (static_cast<long long>(std::nearbyint(objective)) / fee_weight) * fee_weight - 1) {
      StopSearch(&model);
    }
  };
  if (fee_weight > 0) {
    model.Add(NewFeasibleSolutionObserver([&](const CpSolverResponse& response) {
      std::lock_guard<std::mutex> lock(mutex);
      objective = response.objective_value();
      bound = std::max(bound, response.best_objective_bound());
      check();
    }));
    model.Add(NewBestBoundCallback([&](double value) {
      std::lock_guard<std::mutex> lock(mutex);
      bound = std::max(bound, value);
      check();
    }));
  }
  const auto response = SolveCpModel(proto, &model);
  std::string bytes;
  if (!response.SerializeToString(&bytes) || bytes.size() > INT_MAX) return 2;
  *output = std::malloc(bytes.size());
  if (*output == nullptr) return 3;
  std::memcpy(*output, bytes.data(), bytes.size());
  *output_len = static_cast<int>(bytes.size());
  return 0;
}
extern "C" void dmin_free(void* buffer) { std::free(buffer); }
