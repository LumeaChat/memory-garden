#include <bits/stdc++.h>
using namespace std;
using V = vector<int>;
const int MX = 17000;
int strategy, ceiling, expanded;
bool relaxed, island;
unordered_set<string> visited;
int w, h, n, start, tile[MX], depths[MX], ex[MX], seen[MX], tick, q[MX], nodes;
V adj[MX], near4[MX], edges, group[10], pos;
bool st;
struct Hand {
  int c, n, p = -1, slot;
};
struct State {
  vector<char> b;
  vector<Hand> hs;
  V left;
};
using B = vector<char>;
void expose(const B &b) {
  int t = 0;
  ++tick;
  fill_n(ex, n, 0);
  for (int i : edges)
    if (b[i])
      ex[i] = 4 - near4[i].size();
    else
      seen[i] = tick, q[t++] = i;
  for (int k = 0; k < t; k++)
    for (int j : near4[q[k]])
      if (b[j])
        ex[j]++;
      else if (seen[j] != tick)
        seen[j] = tick, q[t++] = j;
}
int low[MX], ts, disc[MX];
bool cut[MX];
int visit(int i, const B &b) {
  int gems = tile[i] >= 0;
  disc[i] = ++ts;
  low[i] = near4[i].size() < 4 ? 0 : ts;
  for (int j : near4[i])
    if (!b[j]) {
      if (disc[j])
        low[i] = min(low[i], disc[j]);
      else {
        int g = visit(j, b);
        gems += g;
        if (g && low[j] >= disc[i])
          cut[i] = true;
        low[i] = min(low[i], low[j]);
      }
    }
  return gems;
}
void findCuts(const B &b) {
  fill_n(cut, n, false);
  fill_n(disc, n, 0);
  ts = 0;
  for (int i : edges)
    if (!b[i] && !disc[i])
      visit(i, b);
}
bool ok(const B &b, int i) {
  int t = 0, need = 0;
  ++tick;
  seen[i] = tick;
  if (!st) {
    for (int j : adj[i])
      if (b[j]) {
        if (!need)
          q[t++] = j, seen[j] = tick;
        need++;
      }
    if (need <= 1)
      return true;
    for (int k = 0; k < t; k++) {
      for (int j : adj[q[k]])
        if (b[j] && seen[j] != tick) {
          seen[j] = tick;
          q[t++] = j;
          if (abs(j / w - i / w) <= 1 && abs(j % w - i % w) <= 1 && !--need)
            return true;
        }
      if (k < 12) {
        bool all = true;
        for (int j : adj[i])
          if (b[j] && seen[j] != tick)
            all = false;
        if (all)
          return true;
      }
    }
    for (int j : adj[i])
      if (b[j] && seen[j] != tick)
        return false;
    return true;
  }
  // Test pending Restore subsets against exact exterior reachability.
  for (int x : edges)
    if (x != i && !b[x])
      seen[x] = tick, q[t++] = x;
  for (int k = 0; k < t; k++)
    for (int y : near4[q[k]])
      if (!b[y] && seen[y] != tick)
        seen[y] = tick, q[t++] = y;
  for (int x : pos)
    if (!b[x] && seen[x] != tick)
      return false;
  return true;
}
bool linked(const B &b, int i) {
  if (!b[start])
    return i == start;
  if (b[i])
    return false;
  for (int j : adj[i])
    if (b[j])
      return true;
  return false;
}
void checkIsland(const B &b) {
  island = relaxed && b[start] && none_of(pos.begin(),pos.end(),[&](int i){return linked(b,i);});
}
bool eligible(B &b, int i, const V &pending, int k) {
  if (st && pending.empty())
    return !cut[i];
  if (k == pending.size())
    return (!st || linked(b, i)) && ok(b, i);
  if (!eligible(b, i, pending, k + 1))
    return false;
  int j = pending[k];
  b[j] = st;
  bool pass = eligible(b, i, pending, k + 1);
  b[j] = !st;
  return pass;
}
int pick(B &b, int c, V &pending) {
  int best = -1;
  for (int i : group[c]) {
    if (st ? ((!relaxed && cut[i]) || (island ? b[i] || !pending.empty() : !linked(b, i))) : !ex[i])
      continue;
    if (best != -1) {
      if (st) {
        int count = 0;
        for (int j : near4[i])
          count += b[j];
        if (count < 2)
          continue;
      } else if (depths[i] > depths[best] ||
                 (depths[i] == depths[best] && ex[i] <= ex[best]))
        continue;
    }
    if (find(pending.begin(), pending.end(), i) != pending.end() ||
        (!relaxed && !eligible(b, i, pending, 0)))
      continue;
    best = i;
    if (st) {
      int count = 0;
      for (int j : near4[i])
        count += b[j];
      if (count >= 2)
        break;
    }
  }
  return best;
}
vector<pair<int, int>> path;
bool dfs(State &s, int rem) {
  if (!rem)
    return s.hs.empty();
  // Settled board + outstanding capacities determine future legal
  // continuations.
  string key(s.b.begin(), s.b.end());
  for (int x : s.left) {
    key += char(x >> 8);
    key += char(x);
  }
  for (auto a : s.hs) {
    key += char(a.c);
    key += char(a.n);
  }
  if (!visited.insert(key).second || --nodes < 0)
    return false;
  ++expanded;
  auto &b = s.b;
  if (!st)
    expose(b);
  if(st) checkIsland(b);
  vector<pair<int, int>> opts;
  for (int c = 0; c < s.left.size(); c++)
    if (s.left[c]) {
      bool busy = false;
      for (auto a : s.hs)
        if (a.c == c)
          busy = true;
      if (busy)
        continue;
      int score = 0;
      for (int i : group[c])
        score += st ? (island ? !b[i] : linked(b, i)) : ex[i] > 0;
      if (score) {
        // Prioritize accessible colours, then favour scarce colours on retry.
        int weight = strategy%2 ? score * 1000 / (s.left[c] + 30) : score;
        opts.push_back({-weight, c});
      }
    }
  sort(opts.begin(), opts.end());
  for (auto [score, c] : opts) {
    if (nodes < 0)
      return false;
    // Vary large batches deterministically. Leave room for a legal tail.
    int nleft = s.left[c];
    int floorSize = max(10, ceiling / 5);
    int target = ceiling - (path.size()*17 + c*7 + st*13) % (ceiling/3+1);
    if(strategy >= 2) target = max(floorSize, target/2);
    int cap = nleft <= ceiling && nleft <= target + floorSize
      ? nleft : min(nleft - floorSize, target);
    if(cap < 10) cap=nleft;
    State z = s;
    z.hs.push_back({c, cap, -1, (int)path.size()});
    V pending;
    int used = 0;
    while (true) {
      if (!st)
        expose(z.b);
      else if (!relaxed)
        findCuts(z.b);
      if(st) checkIsland(z.b);
      for (auto &a : z.hs)
        if (a.p < 0) {
          int i = pick(z.b, a.c, pending);
          if (i >= 0)
            a.p = i, pending.push_back(i);
        }
      if (pending.empty())
        break;
      int i = pending.front();
      pending.erase(pending.begin());
      z.b[i] = st;
      for (auto a = z.hs.begin(); a != z.hs.end(); ++a)
        if (a->p == i) {
          if (a->c == c)
            used++;
          a->p = -1;
          if (!--a->n)
            z.hs.erase(a);
          break;
        }
    }
    if (!used)
      continue;
    if (st && s.hs.size() == 3 && z.hs.size() == 4)
      continue;
    auto bak = path;
    path.push_back({c, cap});
    z.left[c] -= cap;
    int claimed = cap;
    for (int k = z.hs.size() - 1; k >= 0; k--) {
      auto a = z.hs[k];
      if (path[a.slot].second - a.n >= 10 && z.left[a.c] + a.n >= 10) {
        path[a.slot].second -= a.n;
        z.left[a.c] += a.n;
        claimed -= a.n;
        z.hs.erase(z.hs.begin() + k);
      }
    }
    if (z.hs.size() < 4 && dfs(z, rem - claimed))
      return true;
    path = bak;
  }
  return false;
}
int main(int argc, char **argv) {
  relaxed = argc == 1 || string(argv[1]) == "--relaxed";
  string key, line;
  while (cin >> key >> w >> h >> start >> line) {
    auto split=line.find(':');
    ceiling=split==string::npos?75:stoi(line.substr(split+1));
    line=line.substr(0,split);
    n = w * h;
    pos.clear();
    edges.clear();
    for (auto &x : group)
      x.clear();
    for (int i = 0; i < n; i++) {
      adj[i].clear();
      near4[i].clear();
      depths[i] = n;
      tile[i] = line[i] == '.' ? -1 : line[i] - '0';
      if (tile[i] >= 0)
        group[tile[i]].push_back(i);
      for (int a = -1; a <= 1; a++)
        for (int d = -1; d <= 1; d++)
          if ((a || d) && i % w + a >= 0 && i % w + a < w && i / w + d >= 0 &&
              i / w + d < h) {
            int j = i + a + d * w;
            adj[i].push_back(j);
            if (!a || !d)
              near4[i].push_back(j);
          }
      if (near4[i].size() < 4)
        edges.push_back(i);
    }
    for (auto &g : group)
      for (int i : g)
        pos.push_back(i);
    for (int m = 0; m < 2; m++) {
      expanded = 0;
      st = m;
      State s;
      s.b.resize(n);
      for (int i : pos)
        s.b[i] = !st;
      for (auto &g : group)
        s.left.push_back(g.size());
      if (!st) {
        expose(s.b);
        int t = 0;
        for (int i : pos)
          if (ex[i])
            depths[i] = 0, q[t++] = i;
        for (int k = 0; k < t; k++)
          for (int j : adj[q[k]])
            if (tile[j] >= 0 && depths[j] == n)
              depths[j] = depths[q[k]] + 1, q[t++] = j;
      }
      for (strategy = 0; strategy < 4; strategy++) {
        visited.clear();
        nodes = pos.size() / 10 + 90;
        path.clear();
        if (dfs(s, pos.size()))
          break;
      }
      if (argc > 1) cerr << key << " " << m << " " << expanded << endl;
      cout << key << " " << m << " [";
      for (int j = 0; j < path.size(); j++)
        cout << (j ? "," : "") << "[\"" << path[j].first << "\","
             << path[j].second << "]";
      cout << "]" << endl;
    }
  }
}
