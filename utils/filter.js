import get from 'lodash/get';
import fromPairs from 'lodash/fromPairs';
import split from 'lodash/split';
import flatMap from 'lodash/flatMap';
import isEmpty from 'lodash/isEmpty';
import chunk from 'lodash/chunk';
import map from 'lodash/map';
import find from 'lodash/find';
import isArray from 'lodash/isArray';
import omit from 'lodash/omit';
import sortBy from 'lodash/sortBy';
import isString from 'lodash/isString';
import flatten from 'lodash/flatten';
import indexOf from 'lodash/indexOf';
import isObject from 'lodash/isObject';
import assign from 'lodash/assign';

import { removeParameter, addParameter } from 'grandus-lib/utils/url';

import { RESERVED_URI_PARTS } from 'grandus-lib/constants/UrlConstants';
import { CATEGORY_PARAMETERS_SHOW_LIMIT } from 'grandus-lib/constants/AppConstants';

export const replaceKeyForUrlTitle = key =>
  get(find(RESERVED_URI_PARTS, ['key', key]), 'urlTitle', key);

export const replaceUrlTitleForKey = urlTitle =>
  get(find(RESERVED_URI_PARTS, ['urlTitle', urlTitle]), 'key', urlTitle);

const sortChunks = chunks => sortBy(chunks, pair => pair[0]);

export const getSeoTitleData = (filter = {}) => {
  const titleData = [];

  map(get(filter, 'selected.stores.data', []), store => {
    if (get(store, 'name')) {
      titleData.push(get(store, 'name'));
    }
  });

  map(get(filter, 'selected.brands.data', []), brand => {
    if (get(brand, 'name')) {
      titleData.push(get(brand, 'name'));
    }
  });

  map(get(filter, 'selected.storeLocations.data', []), store => {
    if (get(store, 'name')) {
      titleData.push(get(store, 'name'));
    }
  });

  map(get(filter, 'selected.statuses.data', []), status => {
    if (get(status, 'name')) {
      titleData.push(get(status, 'name'));
    }
  });

  map(get(filter, 'selected.parameters.data', []), parameter => {
    map(get(parameter, 'values', []), value => {
      if (get(value, 'value')) {
        titleData.push(get(value, 'value'));
      }
    });
  });

  return titleData;
};

export const hasActiveFilters = (filter = {}) => {
  return !isEmpty(omit(get(filter, 'selected', []), 'category'));
};

export const getApiBodyFromParams = (params = []) => {
  if (!params) {
    return {};
  }

  const newParams = { ...params };
  const apiBody = {};

  map(RESERVED_URI_PARTS, reserved => {
    const identifiedReserved = get(
      newParams,
      [reserved.urlTitle],
      get(newParams, [reserved.key]),
    );
    if (identifiedReserved) {
      if (isArray(reserved.key)) {
        map(reserved.key, (key, index) => {
          apiBody[key] = get(identifiedReserved, `[${index}]`);
        });

        delete newParams[reserved.urlTitle];
      } else {
        apiBody[reserved.key] = isArray(identifiedReserved)
          ? map(identifiedReserved, ir => decodeURIComponent(ir))
          : [decodeURIComponent(identifiedReserved)];
        delete newParams[reserved.urlTitle];
        delete newParams[reserved.key];
      }
    }
  });

  apiBody.param = {};

  map(newParams, (item, key) => {
    if (item) {
      apiBody.param[key] = isArray(item)
        ? map(item, i => decodeURIComponent(i))
        : [decodeURIComponent(item)];
    }
  });

  return apiBody;
};

export const getApiBodyFromPath = path => {
  return getApiBodyFromParams(pathToParams(path));
};

export const queryToQuery = (
  query,
  dataToChange = {},
  toDelete = ['parameters', 'category'],
) => {
  let newQuery = {
    ...query,
    ...dataToChange,
  };

  if (!isEmpty(toDelete)) {
    toDelete.map(key => delete newQuery[key]);
  }

  return newQuery;
};

/* 
    options = {
      encode: bool,
      replace: [{key: newKey}, {key2: newKey2}]
    }
  */
export const queryToQueryString = (
  query,
  dataToChange = {},
  toDelete = ['parameters', 'category'],
  options = {},
) => {
  const queryAdjusted = queryToQuery(
    query,
    isObject(dataToChange) ? dataToChange : {},
    isArray(toDelete) ? toDelete : [],
  );

  let queryParts = [];

  map(queryAdjusted, (value, key) => {
    queryParts.push(
      `${get(options, ['replace', key], key)}=${
        get(options, 'encode') ? encodeURIComponent(value) : value
      }`,
    );
  });

  return queryParts.join('&');
};

export const getCategoryLinkAttributesFromRouter = (router, options = {}) => {
  return getCategoryLinkAttributes(
    get(router, 'query.category'),
    arrayToPath(get(router, 'query.parameters', [])),
    router.query,
    options,
  );
};

//tested
export const getCategoryLinkAttributes = (
  category,
  parameters = '',
  query = {},
  options = {},
) => {
  if (get(options, 'absoluteHref')) {
    return { href: options.absoluteHref };
  }

  const emptyResult = {
    href: {
      pathname: `/`,
      query: {},
    },
    as: {
      pathname: `/`,
      query: {},
    },
  };

  if (!category || !isString(category)) {
    return emptyResult;
  }

  const newQuery = get(options, 'toDelete')
    ? queryToQuery(
        query,
        get(options, 'dataToChange', {}),
        get(options, 'toDelete'),
      )
    : queryToQuery(query, get(options, 'dataToChange', {}));
  return {
    href: {
      pathname: `/kategoria/[category]/[[...parameters]]`,
      query: newQuery,
    },
    as: {
      pathname: `/kategoria/${category}/${parameters}`,
      query: newQuery,
    },
  };
};

export const getCampaignLinkAttributesFromRouter = (router, options = {}) => {
  return getCampaignLinkAttributes(
    get(router, 'query.campaign'),
    arrayToPath(get(router, 'query.parameters', [])),
    router.query,
    options,
  );
};

export const getSearchLinkAttributesFromRouter = (router, options = {}) => {
  return getSearchLinkAttributes(
    encodeURIComponent(get(router, 'query.term')),
    arrayToPath(get(router, 'query.parameters', [])),
    router.query,
    options,
  );
};

export const getCampaignLinkAttributes = (
  campaign,
  parameters = '',
  query = {},
  options = {},
) => {
  const newQuery = get(options, 'toDelete')
    ? queryToQuery(
        query,
        get(options, 'dataToChange', {}),
        get(options, 'toDelete'),
      )
    : queryToQuery(query, get(options, 'dataToChange', {}));
  return {
    href: {
      pathname: `/akcie/[campaign]/[[...parameters]]`,
      query: newQuery,
    },
    as: {
      pathname: `/akcie/${campaign}/${parameters}`,
      query: newQuery,
    },
  };
};

export const getSystemFilterAttributes = (data, key, options = {}) => {
  return {
    parameter: {
      id: key,
      name: get(options, 'name')
        ? get(options, 'name')
        : get(find(RESERVED_URI_PARTS, ['key', key]), 'title', key),
      urlTitle: get(find(RESERVED_URI_PARTS, ['key', key]), 'urlTitle', key),
      values: data,
    },
    handleChange: get(options, 'handleChange'),
    selected: get(options, 'selected'),
    options: {
      styles: get(options, 'styles', {}),
      ...getShowMoreAttributes(
        {
          id: key,
          values: data,
        },
        get(options, 'openedParameter'),
        get(options, 'onClickToggleOpen'),
      ),
      ...options,
    },
  };
};

export const getShowMoreAttributes = (
  parameter,
  opened,
  onClickToggleOpen,
  options = {},
) => {
  return {
    showMoreEnabled:
      get(parameter, 'values', []).length >
      get(options, 'parametersShowLimit', CATEGORY_PARAMETERS_SHOW_LIMIT),
    showMoreActive: !(indexOf(opened, get(parameter, 'id')) >= 0),
    showMoreLimit: get(
      options,
      'parametersShowLimit',
      CATEGORY_PARAMETERS_SHOW_LIMIT,
    ),
    showMoreToggle: onClickToggleOpen,
  };
};

export const getSearchLinkAttributes = (
  searchTerm,
  parameters = '',
  query = {},
  options = {},
) => {
  const newQuery = get(options, 'toDelete')
    ? queryToQuery(
        query,
        get(options, 'dataToChange', {}),
        get(options, 'toDelete'),
      )
    : queryToQuery(query, get(options, 'dataToChange', {}));
  return {
    href: {
      pathname: `/vyhladavanie/[term]/[[...parameters]]`,
      query: newQuery,
    },
    as: {
      pathname: `/vyhladavanie/${searchTerm}/${parameters}`,
      query: newQuery,
    },
  };
};

export const arrayToParams = array => {
  if (isEmpty(array)) {
    return {};
  }
  return fromPairs(
    sortChunks(
      chunk(
        map(array, value => {
          if (indexOf(value, ',') > 0) {
            return map(split(value, ','), val => encodeURIComponent(val));
          } else {
            return map(split(value, '%2C'), val => encodeURIComponent(val));
          }
        }),
        2,
      ),
    ),
  );
};

export const pathToParams = path => {
  if (!path) {
    return {};
  }
  return arrayToParams(split(path, '/'));
};

export const arrayToPath = array => {
  if (isEmpty(array)) {
    return '';
  }
  return flatten(sortChunks(chunk(array, 2))).join('/');
};

export const paramsToPath = params => {
  // Skip parameters without value - they would produce an empty path
  // segment ("//") in the filter URL.
  return arrayToPath(
    flatMap(params, (value, key) =>
      isEmpty(value) || !key ? [] : [key, value],
    ),
  );
};

export const isActive = (parameterTitle, parameterValueTitle, selected) => {
  const parameterSelected = get(selected, [parameterTitle], []);
  return indexOf(parameterSelected, parameterValueTitle) >= 0;
};

export const queryMerge = (queryActual, queryNew) => {
  return assign({}, queryActual, queryNew);
};

export const getFilterUrl = (
  category,
  parameters,
  selected,
  parameterKey,
  parameterValue,
  isRemove = false,
  isReplace = false,
  sortValues = true,
) => {
  const urlSegments = getCategoryLinkAttributes(
    category,
    paramsToPath(
      isRemove
        ? removeParameter(selected, parameterKey, parameterValue)
        : addParameter(
            selected,
            parameterKey,
            parameterValue,
            isReplace,
            sortValues,
          ),
    ),
    parameters, //query
    { toDelete: ['category', 'parameters', 'page'] },
  );

  return get(urlSegments, 'as', '');
};

/*
 * Filter path validation
 * ----------------------
 * /kategoria/<category>/<param>/<value>[,<value>]/...
 */

// RESERVED_URI_PARTS key -> property of filter data (/api/v2/filters) with values
const FILTER_DATA_KEYS = {
  availability: 'availability',
  storeLocation: 'storeLocations',
  condition: 'conditions',
  store: 'stores',
  status: 'statuses',
  tags: 'tags',
  brand: 'brands',
};

// URL parameters which are valid but whose values are not part of filter data
const FILTER_PARAMS_WITHOUT_VALUES = ['marketing-set'];

const PRICE_VALUE_REGEX = /^\d+(\.\d+)?$/;

const safeDecodeURIComponent = value => {
  try {
    return decodeURIComponent(value);
  } catch (e) {
    return null;
  }
};

const splitFilterValues = value => split(value, ',');

const getFilterItemUrlValues = item => {
  if (!isObject(item)) {
    return isString(item) || typeof item === 'number' ? [String(item)] : [];
  }

  const values = [];
  if (get(item, 'urlName') !== undefined && get(item, 'urlName') !== null) {
    values.push(String(item.urlName));
  }
  if (get(item, 'v2-value') !== undefined && get(item, 'v2-value') !== null) {
    values.push(String(item['v2-value']));
  }
  if (isEmpty(values)) {
    const fallback = get(item, 'value', get(item, 'name'));
    if (fallback !== undefined && fallback !== null) {
      values.push(String(fallback));
    }
  }

  return map(values, value => safeDecodeURIComponent(value) ?? value);
};

/**
 * Map of allowed URL values per URL parameter title, built from filter data.
 *
 * @param {object} filterData `data` of /api/v2/filters response
 * @returns {Object<string, Set<string>>}
 */
export const getAllowedFilterValues = (filterData = {}) => {
  const allowed = {};

  const addValues = (urlTitle, values) => {
    if (!urlTitle) {
      return;
    }
    if (!allowed[urlTitle]) {
      allowed[urlTitle] = new Set();
    }
    map(values, item => {
      map(getFilterItemUrlValues(item), value => allowed[urlTitle].add(value));
    });
  };

  map(get(filterData, 'parameters', []), parameter => {
    addValues(get(parameter, 'urlTitle'), get(parameter, 'values', []));
  });

  map(RESERVED_URI_PARTS, reserved => {
    if (isArray(reserved.key)) {
      return;
    }
    const dataKey = FILTER_DATA_KEYS[reserved.key];
    if (dataKey) {
      addValues(reserved.urlTitle, get(filterData, dataKey, []));
    }
  });

  return allowed;
};

/**
 * Structural check of filter path segments (no API data needed):
 * even number of segments, no empty segment / value, no duplicate parameter.
 *
 * @param {string[]} segments catch-all route segments
 * @returns {boolean}
 */
export const isFilterPathShapeValid = segments => {
  if (isEmpty(segments)) {
    return true;
  }

  if (!isArray(segments) || segments.length % 2 !== 0) {
    return false;
  }

  const keys = [];

  for (let i = 0; i < segments.length; i += 2) {
    const key = safeDecodeURIComponent(segments[i]);
    const value = safeDecodeURIComponent(segments[i + 1]);

    if (!key || !key.trim() || !value || !value.trim()) {
      return false;
    }

    if (indexOf(keys, key) >= 0) {
      return false;
    }
    keys.push(key);

    if (splitFilterValues(value).some(v => !v || !v.trim())) {
      return false;
    }
  }

  return true;
};

/**
 * Full check of filter path segments against filter data of the category
 * (unfiltered /api/v2/filters response for the category / campaign).
 *
 * @param {string[]} segments catch-all route segments
 * @param {object} filterData `data` of /api/v2/filters response
 * @returns {boolean}
 */
export const isFilterPathValid = (segments, filterData = {}) => {
  if (isEmpty(segments)) {
    return true;
  }

  if (!isFilterPathShapeValid(segments)) {
    return false;
  }

  const allowed = getAllowedFilterValues(filterData);
  const priceUrlTitle = get(
    find(RESERVED_URI_PARTS, ['hash', 'price']),
    'urlTitle',
  );
  const reservedWithoutData = map(
    RESERVED_URI_PARTS.filter(
      reserved => !isArray(reserved.key) && !FILTER_DATA_KEYS[reserved.key],
    ),
    'urlTitle',
  );

  for (let i = 0; i < segments.length; i += 2) {
    const key = safeDecodeURIComponent(segments[i]);
    const values = splitFilterValues(safeDecodeURIComponent(segments[i + 1]));

    if (priceUrlTitle && key === priceUrlTitle) {
      if (
        values.length !== 2 ||
        !values.every(value => PRICE_VALUE_REGEX.test(value))
      ) {
        return false;
      }
      continue;
    }

    if (
      indexOf(FILTER_PARAMS_WITHOUT_VALUES, key) >= 0 ||
      indexOf(reservedWithoutData, key) >= 0
    ) {
      continue;
    }

    const allowedValues = allowed[key];
    if (!allowedValues || !values.every(value => allowedValues.has(value))) {
      return false;
    }
  }

  return true;
};
