# Independent numerical fixture for three synthetic studies, using only base R.
# Run with Rscript --vanilla reference.R. Output is next to this script.
options(OutDec = ".")

bin <- data.frame(study = c("A", "B", "C"),
                  events1 = c(12, 27, 8), total1 = c(120, 160, 90),
                  events0 = c(19, 18, 21), total0 = c(118, 164, 91))
cont <- data.frame(study = c("A", "B", "C"),
                   estimate = c(-0.4, 0.2, -0.6), se = c(0.15, 0.2, 0.32))

effects <- list(
  RR = with(bin, cbind(y = log(events1 / total1) - log(events0 / total0),
                       v = (1 / events1 - 1 / total1) + (1 / events0 - 1 / total0))),
  OR = with(bin, cbind(y = qlogis(events1 / total1) - qlogis(events0 / total0),
                       v = 1 / events1 + 1 / (total1 - events1) +
                           1 / events0 + 1 / (total0 - events0))),
  MD = with(cont, cbind(y = estimate, v = se^2))
)

pool <- function(measure, model) {
  y <- effects[[measure]][, "y"]
  v <- effects[[measure]][, "v"]
  u <- 1 / v
  df <- length(y) - 1
  q <- sum(u * (y - weighted.mean(y, u))^2)
  i2 <- if (q > df) 100 * (q - df) / q else 0
  tau2 <- if (model == "dl") max(0, (q - df) / (sum(u) - weighted.mean(u, u))) else 0
  w <- 1 / (v + tau2)
  mu <- weighted.mean(y, w)
  se <- 1 / sqrt(sum(w))
  ci <- mu + qnorm(c(0.025, 0.975)) * se
  p <- 2 * pnorm(-abs(mu / se))
  back <- if (measure == "MD") identity else exp
  out <- c(estimate = back(mu), lower = back(ci[1]), upper = back(ci[2]),
           p = p, q = q, i2 = i2, tau2 = tau2)
  stopifnot(all(is.finite(out)), out["lower"] < out["estimate"],
            out["estimate"] < out["upper"], p > 0, p <= 1)
  fields <- sprintf('"%s":%.17g', names(out), out)
  sprintf('  {"measure":"%s","model":"%s",%s}', measure, model,
          paste(fields, collapse = ","))
}

rows <- unlist(lapply(names(effects), function(measure) {
  vapply(c("common", "dl"), function(model) pool(measure, model), character(1))
}))
arg <- grep("^--file=", commandArgs(trailingOnly = FALSE), value = TRUE)
stopifnot(length(arg) == 1, length(rows) == 6)
folder <- dirname(normalizePath(sub("^--file=", "", arg)))
output <- file.path(folder, "expected.json")
con <- file(output, open = "wb")
writeLines(c("[", paste(rows, collapse = ",\n"), "]"), con, sep = "\n")
close(con)
message("Wrote six synthetic scenarios to expected.json using ", R.version.string)
